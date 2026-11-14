const { requestProvider } = require('./providerHttp');
const ProviderResponseCache = require('./providerResponseCache');
const { mapAppleFailure } = require('./providerErrors');
const AppError = require('../utils/AppError');
const musicService = require('./musicService');
const { isIsoCountryCode } = require('../utils/isoCountries');
const musicGenres = require('./musicGenres');

const MUSICBRAINZ_ARTIST_URL = 'https://musicbrainz.org/ws/2/artist/';
const WIKIDATA_SPARQL_URL = 'https://query.wikidata.org/sparql';
const FRESH_COUNTRY_TTL_MS = 15 * 60 * 1000;
const STALE_RESPONSE_TTL_MS = 24 * 60 * 60 * 1000;
const FRESH_ORIGIN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const STALE_ORIGIN_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 24;
const MAX_ARTIST_CANDIDATES = 24;
const responseCache = new ProviderResponseCache({ maxEntries: 100 });
const originCache = new ProviderResponseCache({ maxEntries: 5000 });
const responseMetadata = new WeakMap();

const normalizeText = (value) => String(value || '')
  .toLocaleLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const buildCacheKey = (countryCode, genreId, page, pageSize) => JSON.stringify([
  MUSICBRAINZ_ARTIST_URL,
  countryCode,
  genreId,
  page,
  pageSize,
]);

const markResponseSource = (data, source, cachedAt = null) => {
  if (data && typeof data === 'object') responseMetadata.set(data, { source, cachedAt });
  return data;
};

const getMusicBrainzUserAgent = () => (
  process.env.MUSICBRAINZ_USER_AGENT?.trim()
  || 'Zelit/1.0 (https://github.com/LeviTezempa/My-Music-App)'
);

const getMusicBrainzArtist = (artist) => {
  if (!artist || typeof artist.id !== 'string' || typeof artist.name !== 'string' || !artist.name.trim()) return null;
  const country = String(artist.country || '').toUpperCase();
  return {
    id: artist.id,
    name: artist.name.trim(),
    country: isIsoCountryCode(country) ? country : null,
    aliases: Array.isArray(artist.aliases)
      ? artist.aliases.map((alias) => typeof alias === 'string' ? alias : alias?.name).filter(Boolean)
      : [],
  };
};

const mapInBatches = async (items, batchSize, mapper) => {
  const results = [];
  for (let offset = 0; offset < items.length; offset += batchSize) {
    const batch = await Promise.allSettled(
      items.slice(offset, offset + batchSize).map((item, index) => mapper(item, offset + index)),
    );
    results.push(...batch);
  }
  return results;
};

const creditedArtistMatches = (artistName, verifiedArtist) => {
  const aliases = [verifiedArtist.name, ...(verifiedArtist.aliases || [])]
    .map(normalizeText)
    .filter(Boolean);
  const credits = Array.isArray(artistName) ? artistName : [artistName];
  const creditedNames = credits.flatMap((credit) => String(credit || '')
    .split(/\s+(?:&|and|feat(?:uring)?\.?|ft\.?|with|x)\s+|,\s*/i))
    .map(normalizeText)
    .filter(Boolean);
  const fullCredit = credits.map(normalizeText);
  return aliases.some((alias) => fullCredit.includes(alias) || creditedNames.includes(alias));
};

const mapCountryTrack = (item, verifiedArtists, artistRank = 0, catalogRank = 0, catalogCountry = 'US') => {
  if (!item || typeof item !== 'object' || (!item.trackId && !item.spotifyId) || !item.title || !item.artist) return null;
  const isDeezerTrack = item.spotifyId?.startsWith('deezer-');
  return {
    ...item,
    trackId: isDeezerTrack ? null : item.trackId,
    artistId: isDeezerTrack ? null : item.artistId,
    collectionId: isDeezerTrack ? null : item.collectionId,
    artistViewUrl: isDeezerTrack ? null : item.artistViewUrl,
    verifiedOriginArtists: verifiedArtists.map((artist) => artist.name),
    originCountry: verifiedArtists[0]?.country || null,
    originMetadataSources: [...new Set(verifiedArtists.map((artist) => artist.originSource))],
    catalogCountry,
    artistDiscoveryRank: artistRank + 1,
    catalogRank: catalogRank + 1,
    rankingMode: item.rankingMode || 'catalog-relevance',
    rankingSource: item.rankingSource || 'iTunes Search catalog order; no country chart available',
  };
};

const getWikidataMetadata = async (artists) => {
  const metadataById = new Map();
  const uncached = [];
  for (const artist of artists) {
    const cached = originCache.getFresh(`wikidata:${artist.id}`);
    if (cached) metadataById.set(artist.id, cached.value);
    else uncached.push(artist);
  }
  if (!uncached.length) {
    metadataById.wikidataAvailable = true;
    return metadataById;
  }

  const artistIds = uncached.map((artist) => artist.id).filter((id) => /^[\da-f-]{36}$/i.test(id));
  if (!artistIds.length) {
    uncached.forEach((artist) => metadataById.set(artist.id, { countryCodes: [], aliases: [] }));
    metadataById.wikidataAvailable = false;
    return metadataById;
  }

  const values = artistIds.map((id) => `"${id}"`).join(' ');
  const query = `PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX skos: <http://www.w3.org/2004/02/skos/core#> SELECT ?mbid ?countryCode ?alias WHERE { VALUES ?mbid { ${values} } ?artist wdt:P434 ?mbid; wdt:P495 ?originCountry. ?originCountry wdt:P297 ?countryCode. OPTIONAL { ?artist skos:altLabel ?alias. FILTER(LANG(?alias) = "en" || LANG(?alias) = "") } } LIMIT 1000`;
  try {
    const response = await requestProvider(WIKIDATA_SPARQL_URL, {
      params: { query, format: 'json' },
      headers: {
        Accept: 'application/sparql-results+json',
        'User-Agent': getMusicBrainzUserAgent(),
      },
    }, 'Wikidata');
    const grouped = new Map();
    for (const binding of response.data?.results?.bindings || []) {
      const id = binding.mbid?.value;
      if (!id) continue;
      const current = grouped.get(id) || { countryCodes: [], aliases: [] };
      const countryCode = String(binding.countryCode?.value || '').toUpperCase();
      if (isIsoCountryCode(countryCode) && !current.countryCodes.includes(countryCode)) current.countryCodes.push(countryCode);
      if (binding.alias?.value && !current.aliases.includes(binding.alias.value)) current.aliases.push(binding.alias.value);
      grouped.set(id, current);
    }
    for (const artist of uncached) {
      const metadata = grouped.get(artist.id) || { countryCodes: [], aliases: [] };
      originCache.set(`wikidata:${artist.id}`, metadata, { ttlMs: FRESH_ORIGIN_TTL_MS, staleIfErrorMs: STALE_ORIGIN_TTL_MS });
      metadataById.set(artist.id, metadata);
    }
    metadataById.wikidataAvailable = true;
  } catch (error) {
    mapAppleFailure(error, 'Wikidata', {
      rateLimited: 'WIKIDATA_RATE_LIMITED',
      timeout: 'WIKIDATA_TIMEOUT',
      unavailable: 'WIKIDATA_UNAVAILABLE',
      failed: 'WIKIDATA_FAILED',
    });
    for (const artist of uncached) {
      const stale = originCache.getStale(`wikidata:${artist.id}`);
      metadataById.set(artist.id, stale?.value || { countryCodes: [], aliases: [] });
    }
    metadataById.wikidataAvailable = false;
  }
  return metadataById;
};

const getWikidataCountryArtists = async (countryCode, page, limit) => {
  const key = `wikidata-country:${countryCode}:${page}:${limit}`;
  const result = await originCache.getOrLoad(key, {
    ttlMs: FRESH_ORIGIN_TTL_MS,
    staleIfErrorMs: STALE_ORIGIN_TTL_MS,
    load: async () => {
      const offset = (page - 1) * limit;
      const query = `PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX skos: <http://www.w3.org/2004/02/skos/core#> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX bd: <http://www.bigdata.com/rdf#> SELECT ?mbid ?countryCode ?artistLabel ?alias WHERE { ?country wdt:P297 "${countryCode}". ?artist wdt:P495 ?country; wdt:P434 ?mbid. ?country wdt:P297 ?countryCode. SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } OPTIONAL { ?artist skos:altLabel ?alias. FILTER(LANG(?alias) = "en" || LANG(?alias) = "") } } ORDER BY ?artistLabel LIMIT ${limit} OFFSET ${offset}`;
      try {
        const response = await requestProvider(WIKIDATA_SPARQL_URL, {
          params: { query, format: 'json' },
          headers: {
            Accept: 'application/sparql-results+json',
            'User-Agent': getMusicBrainzUserAgent(),
          },
        }, 'Wikidata');
        const artists = new Map();
        for (const binding of response.data?.results?.bindings || []) {
          const id = binding.mbid?.value;
          const name = binding.artistLabel?.value;
          const code = String(binding.countryCode?.value || '').toUpperCase();
          if (!id || !name || code !== countryCode || !isIsoCountryCode(code)) continue;
          const artist = artists.get(id) || { id, name, country: code, originSource: 'Wikidata P495', aliases: [] };
          if (binding.alias?.value && !artist.aliases.includes(binding.alias.value)) artist.aliases.push(binding.alias.value);
          artists.set(id, artist);
        }
        return [...artists.values()];
      } catch (error) {
        throw mapAppleFailure(error, 'Wikidata', {
          rateLimited: 'WIKIDATA_RATE_LIMITED',
          timeout: 'WIKIDATA_TIMEOUT',
          unavailable: 'WIKIDATA_UNAVAILABLE',
          failed: 'WIKIDATA_FAILED',
        });
      }
    },
  });
  return { artists: result.value, source: result.source };
};

const verifyArtistOrigins = async (artists, selectedCountry) => {
  const wikidata = await getWikidataMetadata(artists);
  const verified = [];
  let unknown = 0;
  let conflicting = 0;
  for (const artist of artists) {
    const wikiMetadata = wikidata.get(artist.id) || { countryCodes: [], aliases: [] };
    const wikidataCountries = new Set(wikiMetadata.countryCodes || []);
    if (artist.country && wikidataCountries.size && !wikidataCountries.has(artist.country)) {
      conflicting += 1;
      continue;
    }
    const countries = new Set([artist.country, ...wikidataCountries].filter(Boolean));
    if (!countries.size) unknown += 1;
    if (!countries.has(selectedCountry)) continue;
    const sources = [];
    if (artist.country === selectedCountry) sources.push('MusicBrainz');
    if (wikiMetadata.countryCodes?.includes(selectedCountry)) sources.push('Wikidata');
    verified.push({
      ...artist,
      country: selectedCountry,
      originSource: sources.join(' + '),
      aliases: [...new Set([...(artist.aliases || []), ...(wikiMetadata.aliases || [])])],
    });
  }
  return { verified, unknown, conflicting, wikidataAvailable: wikidata.wikidataAvailable !== false };
};

const getSearchTerms = (artist, genre) => {
  const terms = [];
  const appendTerm = (term) => {
    const value = String(term || '').trim();
    if (value && !terms.includes(value) && terms.length < 2) terms.push(value);
  };
  const alias = (artist.aliases || []).find((value) => normalizeText(value) !== normalizeText(artist.name));
  if (genre) {
    appendTerm(`${artist.name} ${genre.label}`);
    appendTerm(alias ? `${alias} ${genre.label}` : artist.name);
  } else {
    appendTerm(artist.name);
    appendTerm(alias);
  }
  return terms;
};

const getCountryTracks = async (countryCode, { page = 1, pageSize = DEFAULT_PAGE_SIZE, genreId = '', forceRefresh = false } = {}) => {
  const normalizedCountry = String(countryCode || '').toUpperCase();
  if (!isIsoCountryCode(normalizedCountry)) {
    throw new AppError('A valid ISO 3166-1 alpha-2 country code is required.', 400, 'INVALID_COUNTRY');
  }
  const normalizedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const normalizedPageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(pageSize, 10) || DEFAULT_PAGE_SIZE));
  const normalizedGenre = String(genreId || '').toLowerCase();
  const artistLimit = Math.min(MAX_ARTIST_CANDIDATES, normalizedPageSize * (genreId ? 2 : 1));
  const genre = normalizedGenre ? musicGenres.getGenre(normalizedGenre) : null;
  if (normalizedGenre && !genre) throw Object.assign(new Error('Unsupported music genre.'), { statusCode: 400, code: 'INVALID_GENRE' });
  const key = buildCacheKey(normalizedCountry, normalizedGenre, normalizedPage, normalizedPageSize);
  const result = await responseCache.getOrLoad(key, {
    ttlMs: FRESH_COUNTRY_TTL_MS,
    staleIfErrorMs: STALE_RESPONSE_TTL_MS,
    forceRefresh,
    load: async () => {
      try {
        const artistResponse = await requestProvider(MUSICBRAINZ_ARTIST_URL, {
          params: {
            query: `country:${normalizedCountry}`,
            fmt: 'json',
            inc: 'aliases',
            limit: artistLimit,
            offset: (normalizedPage - 1) * artistLimit,
          },
          headers: { 'User-Agent': getMusicBrainzUserAgent() },
        }, 'MusicBrainz');
        const musicBrainzArtists = Array.isArray(artistResponse.data?.artists)
          ? artistResponse.data.artists.map(getMusicBrainzArtist).filter(Boolean)
          : [];
        const {
          verified: artists,
          unknown: unknownArtistCount,
          conflicting: conflictingArtistCount,
          wikidataAvailable,
        } = await verifyArtistOrigins(musicBrainzArtists, normalizedCountry);
        let wikidataCountryAvailable = true;
        let wikidataCountryHasMore = false;
        let wikidataCountryCandidates = [];
        let wikidataCountryError = null;
        if (artists.length < artistLimit) {
          const wikidataLimit = artistLimit;
          try {
            const result = await getWikidataCountryArtists(normalizedCountry, normalizedPage, wikidataLimit);
            wikidataCountryCandidates = result.artists;
            wikidataCountryHasMore = result.artists.length === wikidataLimit;
          } catch (error) {
            wikidataCountryAvailable = false;
            wikidataCountryError = error;
          }
        }
        const verifiedById = new Map(artists.map((artist) => [artist.id, artist]));
        for (const artist of wikidataCountryCandidates) {
          const existing = verifiedById.get(artist.id);
          if (existing) {
            existing.aliases = [...new Set([...existing.aliases, ...artist.aliases])];
            existing.originSource = [...new Set([existing.originSource, artist.originSource])].join(' + ');
          } else if (verifiedById.size < artistLimit) {
            verifiedById.set(artist.id, artist);
          }
        }
        const verifiedArtists = [...verifiedById.values()];
        if (!verifiedArtists.length && wikidataCountryError) throw wikidataCountryError;
        const tracksById = new Map();
        let fulfilledArtistLookups = 0;
        let failedArtistLookups = 0;
        let lastArtistLookupError = null;
        const artistResults = await mapInBatches(verifiedArtists, 4, async (verifiedArtist, artistIndex) => {
          const searchTerms = getSearchTerms(verifiedArtist, genre);
          let artistTracks = [];
          let successfulLookups = 0;
          const catalogMarkets = (normalizedCountry === 'US' ? ['US'] : [normalizedCountry, 'US'])
            .filter((market) => !musicService.isUnsupportedItunesStorefront(market));
          for (const term of searchTerms) {
            for (const catalogCountry of catalogMarkets) {
              try {
                const items = await musicService.searchTracks(term, { country: catalogCountry });
                successfulLookups += 1;
                const matches = items
                  .filter((item) => creditedArtistMatches(item.artist, verifiedArtist)
                    && (!genre || musicGenres.trackMatchesGenre(item, normalizedGenre)))
                  .map((item, itemIndex) => mapCountryTrack(item, [verifiedArtist], artistIndex, itemIndex, catalogCountry));
                artistTracks.push(...matches);
                if (artistTracks.length) break;
              } catch (error) {
                lastArtistLookupError = error;
              }
            }
          if (artistTracks.length) break;
          }
          if (!genre && !artistTracks.length) {
            const deezerTerms = [verifiedArtist.name, ...(verifiedArtist.aliases || [])].slice(0, 2);
            for (const term of deezerTerms) {
              try {
                const deezerTracks = await musicService.searchDeezerArtistTracks(term);
                successfulLookups += 1;
                artistTracks = deezerTracks
                  .filter((track) => creditedArtistMatches(track.creditedArtists || track.artist, verifiedArtist))
                  .map((track, itemIndex) => mapCountryTrack(track, [verifiedArtist], artistIndex, itemIndex, 'GLOBAL'));
                if (artistTracks.length) break;
              } catch (error) {
                lastArtistLookupError = error;
              }
            }
          }
          if (successfulLookups) fulfilledArtistLookups += 1;
          else failedArtistLookups += 1;
          return artistTracks;
        });

        artistResults.forEach((result) => {
          if (result.status !== 'fulfilled') return;
          result.value.forEach((track) => {
            const existing = tracksById.get(track.spotifyId);
            if (existing) {
              existing.verifiedOriginArtists = [...new Set([...existing.verifiedOriginArtists, ...track.verifiedOriginArtists])];
            } else {
              tracksById.set(track.spotifyId, track);
            }
          });

        });

        if (verifiedArtists.length > 0 && fulfilledArtistLookups === 0 && failedArtistLookups > 0) {
          throw lastArtistLookupError || Object.assign(new Error('No country catalog lookups completed.'), { isTransientProviderFailure: true });
        }

        const rankedCandidates = [...tracksById.values()].sort((left, right) => (
          left.artistDiscoveryRank - right.artistDiscoveryRank
          || left.catalogRank - right.catalogRank
          || String(right.releaseDate || '').localeCompare(String(left.releaseDate || ''))
        ));
        const tracks = rankedCandidates.slice(0, normalizedPageSize);

        return {
          country: normalizedCountry,
          genre: normalizedGenre || null,
          page: normalizedPage,
          pageSize: normalizedPageSize,
          hasMore: musicBrainzArtists.length === artistLimit || wikidataCountryHasMore,
          originCoverage: {
            candidateArtists: musicBrainzArtists.length + wikidataCountryCandidates.length,
            verifiedArtists: verifiedArtists.length,
            unknownArtists: unknownArtistCount,
            conflictingArtists: conflictingArtistCount,
            wikidataAvailable: wikidataAvailable && wikidataCountryAvailable,
            sources: [...new Set(verifiedArtists.map((artist) => artist.originSource))],
          },
          ranking: {
            mode: genre ? 'verified-origin-and-provider-genre' : 'catalog-relevance',
            source: 'MusicBrainz/Wikidata verified artist origin and provider catalog search order; no country popularity chart is implied',
          },
          tracks,
        };
      } catch (error) {
        if (error.isTransientProviderFailure || error instanceof AppError) throw error;
        throw mapAppleFailure(error, 'Music catalog', {
          rateLimited: 'COUNTRY_MUSIC_RATE_LIMITED',
          timeout: 'COUNTRY_MUSIC_TIMEOUT',
          unavailable: 'COUNTRY_MUSIC_UNAVAILABLE',
          failed: 'COUNTRY_MUSIC_FAILED',
        });
      }
    },
    isTransient: (error) => error.isTransientProviderFailure === true,
  });
  return markResponseSource(result.value, result.source, result.cachedAt);
};

module.exports = {
  getCountryTracks,
  getResponseMetadata: (data) => responseMetadata.get(data) || { source: 'provider', cachedAt: null },
  clearCache: () => { responseCache.clear(); originCache.clear(); },
  normalizeText,
  creditedArtistMatches,
  verifyArtistOrigins,
  getWikidataMetadata,
};
