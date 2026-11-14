const TrackCache = require('../models/TrackCache');
const AppError = require('../utils/AppError');
const { getYouTubeReason, mapAppleFailure, mapYouTubeFailure } = require('./providerErrors');
const { requestProvider } = require('./providerHttp');
const ProviderResponseCache = require('./providerResponseCache');
const musicGenres = require('./musicGenres');
const {
  isPublicEmbeddableVideo,
  isSafeApplePreviewUrl,
  getOfficialChannelPreference,
  parseIsoDurationSeconds,
  scoreYouTubeCandidate,
} = require('./musicMatching');
const { isSupportedDirectAudioUrl } = require('../utils/audioSources');
const { isIsoCountryCode } = require('../utils/isoCountries');

const GLOBAL_CHART_URL = 'https://api.deezer.com/chart/0/tracks';
const DEEZER_CHART_BASE_URL = 'https://api.deezer.com/chart';
const DEEZER_SEARCH_URL = 'https://api.deezer.com/search';
const ITUNES_SEARCH_URL = 'https://itunes.apple.com/search';
const ITUNES_LOOKUP_URL = 'https://itunes.apple.com/lookup';
const YOUTUBE_SEARCH_URL = 'https://www.googleapis.com/youtube/v3/search';
const YOUTUBE_VIDEOS_URL = 'https://www.googleapis.com/youtube/v3/videos';
const FRESH_CHART_TTL_MS = 90 * 1000;
const FRESH_SEARCH_TTL_MS = 2 * 60 * 1000;
const FRESH_LOOKUP_TTL_MS = 60 * 60 * 1000;
const STALE_RESPONSE_TTL_MS = 24 * 60 * 60 * 1000;
const GLOBAL_CHART_ENRICHMENT_LIMIT = 16;
const GLOBAL_CHART_ENRICHMENT_BATCH_SIZE = 4;
const DEFAULT_DISCOVERY_PAGE_SIZE = 12;
const MAX_DISCOVERY_PAGE_SIZE = 24;
const GENRE_CATALOG_MARKETS = ['US', 'GB', 'NG', 'ZA', 'MX', 'BR'];
const responseCache = new ProviderResponseCache({ maxEntries: 250 });
const responseMetadata = new WeakMap();
const unsupportedItunesStorefronts = new Map();
const ITUNES_STOREFRONT_NEGATIVE_TTL_MS = 15 * 60 * 1000;

const buildCacheKey = (url, params = {}) => JSON.stringify([
  url,
  Object.entries(params).sort(([left], [right]) => left.localeCompare(right)),
]);

const markResponseSource = (data, source, cachedAt = null) => {
  if (data && typeof data === 'object') responseMetadata.set(data, { source, cachedAt });
  return data;
};

const getCachedProviderResponse = async ({ key, ttlMs, forceRefresh = false, load }) => {
  const result = await responseCache.getOrLoad(key, {
    ttlMs,
    staleIfErrorMs: STALE_RESPONSE_TTL_MS,
    forceRefresh,
    load,
    isTransient: (error) => error.isTransientProviderFailure === true,
  });
  return markResponseSource(result.value, result.source, result.cachedAt);
};

exports.getResponseMetadata = (data) => responseMetadata.get(data) || { source: 'provider', cachedAt: null };
exports.clearProviderResponseCache = () => {
  responseCache.clear();
  unsupportedItunesStorefronts.clear();
};
exports.isUnsupportedItunesStorefront = (country) => {
  const code = String(country || '').toUpperCase();
  const expiresAt = unsupportedItunesStorefronts.get(code);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    unsupportedItunesStorefronts.delete(code);
    return false;
  }
  return true;
};

const getArtworkUrl = (url) => {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return null;
  return url.replace(/\/\d+x\d+bb(?=\.)/i, '/600x600bb');
};

const mapAppleTrack = (item, index = 0) => {
  if (!item || typeof item !== 'object') return null;
  const providerTrackId = item.trackId
    || (typeof item.id === 'string' && /^\d+$/.test(item.id) ? item.id : null);
  const title = item.name || item.trackName;
  const artist = item.artistName;
  if (!providerTrackId || typeof title !== 'string' || !title.trim() || typeof artist !== 'string' || !artist.trim()) {
    return null;
  }

  const genres = Array.isArray(item.genres)
    ? item.genres.filter((genre) => genre?.name && genre.name !== 'Music').map((genre) => genre.name)
    : [];

  return {
    spotifyId: `itunes-${providerTrackId}`,
    trackId: String(providerTrackId),
    title: title.trim(),
    artist: artist.trim(),
    artistId: item.artistId ? String(item.artistId) : null,
    artistViewUrl: item.artistViewUrl || item.artistUrl || null,
    collectionId: item.collectionId ? String(item.collectionId) : null,
    album: item.collectionName || null,
    genre: item.primaryGenreName || genres[0] || null,
    genres,
    artwork: getArtworkUrl(item.artworkUrl100 || item.artworkUrl),
    trackViewUrl: item.trackViewUrl || item.url || null,
    previewUrl: isSafeApplePreviewUrl(item.previewUrl) ? item.previewUrl : null,
    durationMs: Number.isFinite(item.trackTimeMillis) ? item.trackTimeMillis : null,
    releaseDate: item.releaseDate ? item.releaseDate.split('T')[0] : null,
    isStreamable: item.isStreamable === true,
    contentAdvisory: item.contentAdvisoryRating || item.trackExplicitness || null,
    sourceIndex: index,
  };
};

const mapGlobalChartTrack = (item, index = 0) => {
  if (!item || typeof item !== 'object' || !item.id || !item.title || !item.artist?.name) return null;
  return {
    spotifyId: `deezer-${item.id}`,
    trackId: null,
    title: String(item.title).trim(),
    artist: String(item.artist.name).trim(),
    creditedArtists: [...new Set([
      item.artist.name,
      ...(Array.isArray(item.contributors) ? item.contributors.map((contributor) => contributor?.name) : []),
    ].filter(Boolean).map((name) => String(name).trim()))],
    artistId: item.artist.id ? String(item.artist.id) : null,
    artistViewUrl: item.artist.link || null,
    collectionId: item.album?.id ? String(item.album.id) : null,
    album: item.album?.title || null,
    genre: null,
    artwork: item.album?.cover_xl || item.album?.cover_big || item.album?.cover || null,
    trackViewUrl: item.link || null,
    previewUrl: null,
    durationMs: Number.isFinite(item.duration) ? item.duration * 1000 : null,
    releaseDate: null,
    isStreamable: item.readable !== false,
    chartRank: index + 1,
    providerRank: Number.isFinite(item.rank) ? item.rank : null,
    rankingSource: 'Deezer worldwide chart order',
  };
};

const mapDeezerSearchTrack = (item, index = 0) => {
  const track = mapGlobalChartTrack(item, index);
  if (!track) return null;
  return {
    ...track,
    chartRank: null,
    rankingMode: 'provider-search',
    rankingSource: 'Deezer Search result order; not a chart position',
  };
};

const normalizeTrackText = (value) => String(value || '')
  .toLocaleLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const enrichGlobalTrack = async (track) => {
  const items = await exports.searchTracks(`${track.artist} ${track.title}`);
  const normalizedTitle = normalizeTrackText(track.title);
  const normalizedArtist = normalizeTrackText(track.artist);
  const match = items.find((item) => normalizeTrackText(item.title) === normalizedTitle
    && normalizeTrackText(item.artist).includes(normalizedArtist));
  return match
    ? { ...match, chartRank: track.chartRank, providerRank: track.providerRank, rankingSource: track.rankingSource }
    : track;
};

const getPreviewUrl = async (track) => {
  if (isSafeApplePreviewUrl(track.previewUrl)) return track.previewUrl;

  const trackId = track.trackId || /^itunes-(\d+)$/.exec(track.spotifyId || '')?.[1];
  if (!trackId) return null;

  try {
    const item = await exports.getTrackDetails(trackId);
    return isSafeApplePreviewUrl(item?.previewUrl) ? item.previewUrl : null;
  } catch (error) {
    console.error('iTunes preview lookup failed:', error.code || error.response?.status || 'network error');
    return null;
  }
};

const resolveToApplePreview = async (track, reason, error = null, failureCode = 'PLAYBACK_UNAVAILABLE') => {
  const previewUrl = await getPreviewUrl(track);
  if (previewUrl) {
    return { source: null, previewUrl, isPreview: true, fullPlaybackUnavailable: true, fallbackMessage: reason || 'Full-length playback is unavailable for this track.' };
  }
  if (error) throw mapYouTubeFailure(error);
  throw new AppError(reason, 503, failureCode);
};

const getTrackId = (value) => {
  if (value?.id?.videoId && typeof value.id.videoId === 'string') return value.id.videoId;
  return null;
};

const verifyYouTubeVideos = async (videoIds, apiKey) => {
  const response = await requestProvider(YOUTUBE_VIDEOS_URL, {
    params: {
      part: 'snippet,status,contentDetails',
      id: videoIds.join(','),
      key: apiKey,
    },
  }, 'YouTube');
  if (!Array.isArray(response.data?.items)) throw new Error('Unexpected YouTube video detail response');
  return response.data.items.filter((video) => isPublicEmbeddableVideo(video, 'US'));
};

exports.getTrendingTracks = async ({ forceRefresh = false } = {}) => getCachedProviderResponse({
  key: buildCacheKey(GLOBAL_CHART_URL, { scope: 'worldwide', feed: 'top-tracks' }),
  ttlMs: FRESH_CHART_TTL_MS,
  forceRefresh,
  load: async () => {
    try {
      const response = await requestProvider(GLOBAL_CHART_URL, { params: { limit: 50 } }, 'Deezer');
      const items = response.data?.data;
      if (!Array.isArray(items)) {
        throw new AppError('The worldwide chart returned an invalid response.', 502, 'GLOBAL_CHART_INVALID_RESPONSE');
      }
      const candidates = items.map(mapGlobalChartTrack).filter(Boolean);
      if (!candidates.length) {
        throw new AppError('The worldwide chart returned no usable entries.', 502, 'GLOBAL_CHART_EMPTY');
      }
      const enrichedCandidates = [...candidates];
      const enrichmentLimit = Math.min(GLOBAL_CHART_ENRICHMENT_LIMIT, candidates.length);
      for (let offset = 0; offset < enrichmentLimit; offset += GLOBAL_CHART_ENRICHMENT_BATCH_SIZE) {
        const batch = await Promise.all(candidates.slice(offset, offset + GLOBAL_CHART_ENRICHMENT_BATCH_SIZE).map(async (candidate) => {
          try {
            return await enrichGlobalTrack(candidate);
          } catch (error) {
            console.error('Worldwide chart track enrichment failed:', error.code || error.response?.status || 'provider error');
            return candidate;
          }
        }));
        batch.forEach((track, index) => { enrichedCandidates[offset + index] = track; });
      }
      return enrichedCandidates;
    } catch (error) {
      if (error instanceof AppError) throw error;
      console.error('Worldwide chart request failed:', error.code || error.response?.status || 'network error');
      throw mapAppleFailure(error, 'Worldwide music chart', {
        rateLimited: 'GLOBAL_CHART_RATE_LIMITED',
        timeout: 'GLOBAL_CHART_TIMEOUT',
        unavailable: 'GLOBAL_CHART_UNAVAILABLE',
        failed: 'GLOBAL_CHART_FAILED',
      });
    }
  },
});

exports.getGenreCatalog = () => musicGenres.getGenreCatalog();

exports.searchDeezerArtistTracks = async (query, { forceRefresh = false } = {}) => {
  const params = { q: query.trim(), limit: 25 };
  return getCachedProviderResponse({
    key: buildCacheKey(DEEZER_SEARCH_URL, params),
    ttlMs: FRESH_SEARCH_TTL_MS,
    forceRefresh,
    load: async () => {
      try {
        const response = await requestProvider(DEEZER_SEARCH_URL, { params }, 'Deezer');
        const items = response.data?.data;
        if (!Array.isArray(items)) throw new AppError('Deezer Search returned an invalid response.', 502, 'DEEZER_SEARCH_INVALID_RESPONSE');
        const tracks = items.map(mapDeezerSearchTrack).filter(Boolean);
        if (items.length && !tracks.length) throw new AppError('Deezer Search returned no usable tracks.', 502, 'DEEZER_SEARCH_INVALID_RESPONSE');
        return tracks;
      } catch (error) {
        if (error instanceof AppError) throw error;
        throw mapAppleFailure(error, 'Deezer Search', {
          rateLimited: 'DEEZER_RATE_LIMITED',
          timeout: 'DEEZER_SEARCH_TIMEOUT',
          unavailable: 'DEEZER_SEARCH_UNAVAILABLE',
          failed: 'DEEZER_SEARCH_FAILED',
        });
      }
    },
  });
};

exports.getGenreTracks = async (genreId, { page = 1, pageSize = DEFAULT_DISCOVERY_PAGE_SIZE, forceRefresh = false } = {}) => {
  const genre = musicGenres.getGenre(genreId);
  if (!genre) throw new AppError('A supported genre is required.', 400, 'INVALID_GENRE');
  const normalizedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const normalizedPageSize = Math.min(MAX_DISCOVERY_PAGE_SIZE, Math.max(1, Number.parseInt(pageSize, 10) || DEFAULT_DISCOVERY_PAGE_SIZE));
  const key = JSON.stringify(['global-genre', genre.id, normalizedPage, normalizedPageSize]);
  return getCachedProviderResponse({
    key,
    ttlMs: FRESH_SEARCH_TTL_MS,
    forceRefresh,
    load: async () => {
      const errors = [];
      let chartSucceeded = false;
      let searchSucceeded = false;
      let chartMatches = [];
      const catalogMatches = [];
      if (genre.deezerGenreId) {
        try {
          const chartResponse = await requestProvider(`${DEEZER_CHART_BASE_URL}/${genre.deezerGenreId}/tracks`, {
            params: { limit: 50 },
          }, 'Deezer');
          const candidates = Array.isArray(chartResponse.data?.data)
            ? chartResponse.data.data.map(mapGlobalChartTrack).filter(Boolean)
            : [];
          if (candidates.length) {
            const enriched = [...candidates];
            if (genre.requireCatalogGenreMatch) {
              const enrichmentLimit = Math.min(8, candidates.length);
              for (let offset = 0; offset < enrichmentLimit; offset += GLOBAL_CHART_ENRICHMENT_BATCH_SIZE) {
                const batch = await Promise.all(candidates.slice(offset, offset + GLOBAL_CHART_ENRICHMENT_BATCH_SIZE).map(async (candidate) => {
                  try { return await enrichGlobalTrack(candidate); }
                  catch { return candidate; }
                }));
                batch.forEach((track, index) => { enriched[offset + index] = track; });
              }
            }
            chartMatches = genre.requireCatalogGenreMatch
              ? enriched
                .filter((track) => musicGenres.trackMatchesGenre(track, genre.id))
                .map((track) => ({
                  ...track,
                  genreMatchSource: 'itunes-genre-metadata',
                  genreMetadataSource: 'iTunes provider genre metadata',
                  rankingMode: 'genre-chart',
                  rankingSource: `Deezer ${genre.label} genre chart order`,
                }))
              : enriched.map((track) => ({
                ...track,
                genre: genre.label,
                genres: [genre.label],
                genreMetadataSource: 'Deezer genre chart category',
                genreChartCategory: genre.id,
                genreMatchSource: 'deezer-genre-chart',
                rankingMode: 'genre-chart',
                rankingSource: `Deezer ${genre.label} genre chart order`,
              }));
            chartSucceeded = chartMatches.length > 0;
          }
        } catch (error) {
          errors.push(error);
        }
      }

      const genreSearchTerms = musicGenres.getGenreSearchTerms(genre.id).slice(0, 2);
      const catalogMarkets = [];
      const catalogTarget = ((normalizedPage - 1) * normalizedPageSize) + normalizedPageSize + 1;
      const discoveredTrackIds = new Set(chartMatches.map((track) => track.spotifyId));
      for (const market of GENRE_CATALOG_MARKETS) {
        if (exports.isUnsupportedItunesStorefront(market)) continue;
        if (chartMatches.length + catalogMatches.length >= catalogTarget) break;
        let marketHadMatches = false;
        for (const [termIndex, term] of genreSearchTerms.entries()) {
          try {
            const results = await exports.searchTracks(term, {
              forceRefresh: forceRefresh && market === GENRE_CATALOG_MARKETS[0] && termIndex === 0,
              country: market,
            });
            searchSucceeded = true;
            results.forEach((track, index) => {
              if (!musicGenres.trackMatchesGenre(track, genre.id)) return;
              marketHadMatches = true;
              if (discoveredTrackIds.has(track.spotifyId)) return;
              discoveredTrackIds.add(track.spotifyId);
              catalogMatches.push({
                ...track,
                catalogCountry: market,
                catalogRank: index + 1,
                genreMatchSource: 'itunes-genre-metadata',
                rankingSource: 'iTunes Search catalog relevance (not a chart rank)',
              });
            });
            if (marketHadMatches) break;
          } catch (error) {
            errors.push(error);
          }
        }
        if (marketHadMatches) catalogMarkets.push(market);
      }

      if (!chartSucceeded && !searchSucceeded && errors.length) {
        throw errors.find((error) => error.isTransientProviderFailure) || errors[0];
      }

      const merged = new Map();
      [...chartMatches, ...catalogMatches].forEach((track) => {
        const existing = merged.get(track.spotifyId);
        if (existing) {
          existing.genreMatchSource = `${existing.genreMatchSource}+${track.genreMatchSource}`;
        } else {
          merged.set(track.spotifyId, track);
        }
      });
      const allTracks = [...merged.values()];
      const offset = (normalizedPage - 1) * normalizedPageSize;
      const tracks = allTracks.slice(offset, offset + normalizedPageSize);
      return {
        genre: genre.id,
        page: normalizedPage,
        pageSize: normalizedPageSize,
        hasMore: allTracks.length > offset + normalizedPageSize,
        ranking: {
          mode: chartMatches.length ? 'global-chart-plus-catalog' : 'catalog-relevance',
          chartMatches: chartMatches.length,
          catalogMatches: catalogMatches.length,
          catalogMarkets: [...new Set(catalogMarkets)],
          source: chartMatches.length
            ? catalogMatches.length
              ? `Deezer ${genre.label} chart rank with iTunes genre metadata from ${[...new Set(catalogMarkets)].join(', ')} filling additional matches.`
              : `Deezer ${genre.label} worldwide chart order; no iTunes catalog matches were added.`
            : `iTunes Search catalog relevance across ${[...new Set(catalogMarkets)].join(', ') || 'available'} storefronts; no global genre chart match was available.`,
        },
        tracks,
      };
    },
  });
};

exports.searchTracks = async (query, { forceRefresh = false, country = 'us' } = {}) => {
  const countryCode = String(country || 'us').toUpperCase();
  if (!isIsoCountryCode(countryCode)) throw new AppError('A valid iTunes storefront country is required.', 400, 'INVALID_CATALOG_COUNTRY');
  if (exports.isUnsupportedItunesStorefront(countryCode)) {
    const error = new AppError('This iTunes storefront is unavailable.', 502, 'ITUNES_STOREFRONT_UNAVAILABLE');
    error.upstreamStatus = 400;
    throw error;
  }
  const params = { term: query.trim(), entity: 'song', media: 'music', country: countryCode.toLowerCase(), limit: 25 };
  return getCachedProviderResponse({
    key: buildCacheKey(ITUNES_SEARCH_URL, params),
    ttlMs: FRESH_SEARCH_TTL_MS,
    forceRefresh,
    load: async () => {
      try {
        const response = await requestProvider(ITUNES_SEARCH_URL, { params }, 'iTunes');
        const items = response.data?.results;
        if (!Array.isArray(items)) {
          throw new AppError('iTunes Search returned an invalid response.', 502, 'ITUNES_SEARCH_INVALID_RESPONSE');
        }
        const tracks = items.map(mapAppleTrack).filter(Boolean);
        if (items.length > 0 && tracks.length === 0) {
          throw new AppError('iTunes Search returned no usable catalog records.', 502, 'ITUNES_SEARCH_INVALID_RESPONSE');
        }
        return tracks;
      } catch (error) {
        if (error instanceof AppError) throw error;
        console.error('iTunes search request failed:', error.code || error.response?.status || 'network error');
        const mappedError = mapAppleFailure(error, 'iTunes Search', {
          rateLimited: 'ITUNES_RATE_LIMITED',
          timeout: 'ITUNES_SEARCH_TIMEOUT',
          unavailable: 'ITUNES_SEARCH_UNAVAILABLE',
          failed: 'ITUNES_SEARCH_FAILED',
        });
        if ([400, 403].includes(mappedError.upstreamStatus)) {
          unsupportedItunesStorefronts.set(countryCode, Date.now() + ITUNES_STOREFRONT_NEGATIVE_TTL_MS);
        }
        throw mappedError;
      }
    },
  });
};

exports.getTrackDetails = async (trackId, { forceRefresh = false } = {}) => {
  const params = { id: trackId, country: 'us' };
  return getCachedProviderResponse({
    key: buildCacheKey(ITUNES_LOOKUP_URL, params),
    ttlMs: FRESH_LOOKUP_TTL_MS,
    forceRefresh,
    load: async () => {
      try {
        const response = await requestProvider(ITUNES_LOOKUP_URL, { params }, 'iTunes');
        const item = response.data?.results?.find((result) => result.wrapperType === 'track');
        const track = mapAppleTrack(item);
        if (!track) throw new AppError('Track not found in the iTunes catalog.', 404, 'TRACK_NOT_FOUND');
        return track;
      } catch (error) {
        if (error instanceof AppError) throw error;
        console.error('iTunes track lookup failed:', error.code || error.response?.status || 'network error');
        throw mapAppleFailure(error, 'iTunes Lookup', {
          rateLimited: 'ITUNES_RATE_LIMITED',
          timeout: 'ITUNES_LOOKUP_TIMEOUT',
          unavailable: 'ITUNES_LOOKUP_UNAVAILABLE',
          failed: 'ITUNES_LOOKUP_FAILED',
        });
      }
    },
  });
};

exports.getArtistDetails = async (artistId, { forceRefresh = false } = {}) => {
  const params = { id: artistId, entity: 'song', limit: 25, country: 'us' };
  return getCachedProviderResponse({
    key: buildCacheKey(ITUNES_LOOKUP_URL, params),
    ttlMs: FRESH_LOOKUP_TTL_MS,
    forceRefresh,
    load: async () => {
      try {
        const response = await requestProvider(ITUNES_LOOKUP_URL, { params }, 'iTunes');
        const results = response.data?.results;
        if (!Array.isArray(results)) {
          throw new AppError('iTunes Lookup returned an invalid artist response.', 502, 'ITUNES_ARTIST_INVALID_RESPONSE');
        }

        const artist = results.find((result) => result.wrapperType === 'artist');
        if (!artist || !artist.artistId || !artist.artistName) {
          throw new AppError('Artist not found in the iTunes catalog.', 404, 'ARTIST_NOT_FOUND');
        }

        return {
          id: String(artist.artistId),
          name: artist.artistName,
          genre: artist.primaryGenreName || null,
          artistType: artist.artistType || null,
          artistViewUrl: artist.artistLinkUrl || null,
          tracks: results.filter((result) => result.wrapperType === 'track').map(mapAppleTrack).filter(Boolean),
        };
      } catch (error) {
        if (error instanceof AppError) throw error;
        console.error('iTunes artist lookup failed:', error.code || error.response?.status || 'network error');
        throw mapAppleFailure(error, 'iTunes Lookup', {
          rateLimited: 'ITUNES_RATE_LIMITED',
          timeout: 'ITUNES_LOOKUP_TIMEOUT',
          unavailable: 'ITUNES_LOOKUP_UNAVAILABLE',
          failed: 'ITUNES_ARTIST_LOOKUP_FAILED',
        });
      }
    },
  });
};

exports.getAlbumDetails = async (collectionId, { forceRefresh = false } = {}) => {
  const params = { id: collectionId, entity: 'song', country: 'us' };
  return getCachedProviderResponse({
    key: buildCacheKey(ITUNES_LOOKUP_URL, params),
    ttlMs: FRESH_LOOKUP_TTL_MS,
    forceRefresh,
    load: async () => {
      try {
        const response = await requestProvider(ITUNES_LOOKUP_URL, { params }, 'iTunes');
        const results = response.data?.results;
        if (!Array.isArray(results)) throw new AppError('iTunes Lookup returned an invalid album response.', 502, 'ITUNES_ALBUM_INVALID_RESPONSE');
        const album = results.find((item) => item.wrapperType === 'collection');
        if (!album || !album.collectionId || !album.collectionName || !album.artistName) {
          throw new AppError('Album not found in the iTunes catalog.', 404, 'ALBUM_NOT_FOUND');
        }
        return {
          id: String(album.collectionId),
          title: album.collectionName,
          artist: album.artistName,
          artistId: album.artistId ? String(album.artistId) : null,
          artwork: getArtworkUrl(album.artworkUrl100),
          releaseDate: album.releaseDate ? album.releaseDate.split('T')[0] : null,
          trackCount: album.trackCount || 0,
          genre: album.primaryGenreName || null,
          albumViewUrl: album.collectionViewUrl || null,
          tracks: results.filter((item) => item.wrapperType === 'track').map(mapAppleTrack).filter(Boolean),
        };
      } catch (error) {
        if (error instanceof AppError) throw error;
        console.error('iTunes album lookup failed:', error.code || error.response?.status || 'network error');
        throw mapAppleFailure(error, 'iTunes Lookup', {
          rateLimited: 'ITUNES_RATE_LIMITED',
          timeout: 'ITUNES_LOOKUP_TIMEOUT',
          unavailable: 'ITUNES_LOOKUP_UNAVAILABLE',
          failed: 'ITUNES_ALBUM_LOOKUP_FAILED',
        });
      }
    },
  });
};

exports.resolveTrack = async ({ spotifyId, trackId, title, artist, previewUrl, directAudioUrl, directAudioFormat, durationMs }) => {
  const track = { spotifyId, trackId, title, artist, previewUrl, durationMs: Number(durationMs) || null };
  if (isSupportedDirectAudioUrl(directAudioUrl, directAudioFormat)) {
    return {
      source: 'direct_audio',
      audioUrl: directAudioUrl,
      audioFormat: directAudioFormat || null,
      isPreview: false,
    };
  }
  if (!track.durationMs && trackId) {
    try {
      track.durationMs = (await exports.getTrackDetails(trackId)).durationMs;
    } catch {
      // A missing catalog duration limits confidence checks but must not block a validated video match.
    }
  }
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();

  if (!apiKey) {
    return resolveToApplePreview(
      track,
      'YouTube API credentials are not configured. Full-length playback is unavailable.',
      null,
      'YOUTUBE_API_KEY_MISSING',
    );
  }

  try {
    const cachedTrack = await TrackCache.findOne({ spotifyId });
    if (cachedTrack?.verified) {
      const cachedVideos = await verifyYouTubeVideos([cachedTrack.youtubeId], apiKey);
      const cachedVideo = cachedVideos.find((video) => video.id === cachedTrack.youtubeId);
      const cachedDurationSeconds = parseIsoDurationSeconds(cachedVideo?.contentDetails?.duration);
      const expectedDurationSeconds = track.durationMs ? track.durationMs / 1000 : null;
      const cachedDurationMatches = !expectedDurationSeconds || (
        cachedDurationSeconds >= expectedDurationSeconds * 0.65
        && cachedDurationSeconds <= expectedDurationSeconds * 1.6
      );
      if (cachedVideo && cachedDurationMatches) {
        return {
          youtubeId: cachedTrack.youtubeId,
          source: 'youtube',
          isPreview: false,
          durationSeconds: cachedDurationSeconds,
          channelTitle: cachedVideo.snippet?.channelTitle || null,
        };
      }
      await TrackCache.deleteOne({ _id: cachedTrack._id });
    } else if (cachedTrack) {
      await TrackCache.deleteOne({ _id: cachedTrack._id });
    }
  } catch (error) {
    if (error.response) return resolveToApplePreview(track, '', error);
    console.error('Track cache lookup failed:', error.name || 'database error');
    return resolveToApplePreview(track, 'Playback could not be resolved right now.');
  }

  let candidates;
  try {
    const response = await requestProvider(YOUTUBE_SEARCH_URL, {
      params: {
        part: 'snippet',
        q: `${artist} ${title} official audio`,
        type: 'video',
        maxResults: 5,
        key: apiKey,
      },
    }, 'YouTube');
    if (!Array.isArray(response.data?.items)) throw new Error('Unexpected YouTube search response');
    candidates = response.data.items
      .map((item) => {
        const videoId = getTrackId(item);
        const score = scoreYouTubeCandidate(track, {
          title: item.snippet?.title,
          channelTitle: item.snippet?.channelTitle,
        });
        return videoId && score !== null ? { videoId, score } : null;
      })
      .filter(Boolean)
      .map((candidate) => {
        const item = response.data.items.find((entry) => getTrackId(entry) === candidate.videoId);
        return { ...candidate, officialPreference: getOfficialChannelPreference(artist, item?.snippet) };
      })
      .sort((left, right) => right.officialPreference - left.officialPreference || right.score - left.score);
  } catch (error) {
    console.error('YouTube search failed:', getYouTubeReason(error) || error.code || error.response?.status || 'invalid response');
    return resolveToApplePreview(track, '', error);
  }

  if (!candidates.length) {
    return resolveToApplePreview(track, 'No confidently matched YouTube video or Apple preview is available for this track.');
  }

  let validVideo;
  try {
    const videos = await verifyYouTubeVideos(candidates.map((candidate) => candidate.videoId), apiKey);
    for (const candidate of candidates) {
      const video = videos.find((entry) => entry.id === candidate.videoId);
      if (!video || !isPublicEmbeddableVideo(video, 'US')) continue;
      const actualSeconds = parseIsoDurationSeconds(video.contentDetails?.duration);
      const expectedSeconds = track.durationMs ? track.durationMs / 1000 : null;
      const durationMatches = !expectedSeconds || (actualSeconds >= expectedSeconds * 0.65 && actualSeconds <= expectedSeconds * 1.6);
      const isRelevantMatch = scoreYouTubeCandidate(track, {
        title: video.snippet?.title,
        channelTitle: video.snippet?.channelTitle,
      }) !== null;
      if (durationMatches && isRelevantMatch) {
        validVideo = video;
        break;
      }
    }
  } catch (error) {
    console.error('YouTube availability check failed:', getYouTubeReason(error) || error.code || error.response?.status || 'invalid response');
    return resolveToApplePreview(track, '', error);
  }

  if (!validVideo) {
    return resolveToApplePreview(track, 'No available, embeddable video or Apple preview was found for this track.');
  }

  try {
    await TrackCache.findOneAndUpdate(
      { spotifyId },
      { $set: {
        title,
        artist,
        youtubeId: validVideo.id,
        verified: true,
        durationSeconds: parseIsoDurationSeconds(validVideo.contentDetails?.duration),
        channelTitle: validVideo.snippet?.channelTitle || null,
        createdAt: new Date(),
      } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    console.error('Verified video cache write failed:', error.code || error.name || 'database error');
  }

  return {
    youtubeId: validVideo.id,
    source: 'youtube',
    isPreview: false,
    durationSeconds: parseIsoDurationSeconds(validVideo.contentDetails?.duration),
    channelTitle: validVideo.snippet?.channelTitle || null,
  };
};

exports.resolvePlayableTracks = async (tracks, targetCount = 12) => {
  const playable = [];
  const candidates = Array.isArray(tracks) ? tracks : [];
  const batchSize = 4;

  for (let offset = 0; offset < candidates.length && playable.length < targetCount; offset += batchSize) {
    const batch = candidates.slice(offset, offset + batchSize);
    const results = await Promise.all(batch.map(async (track) => {
      try {
        if (isSafeApplePreviewUrl(track.previewUrl)) {
          return {
            ...track,
            playback: { source: 'apple_preview', previewUrl: track.previewUrl },
          };
        }
        const playback = await exports.resolveTrack(track);
        if (playback?.youtubeId && playback.source === 'youtube') {
          return {
            ...track,
            playback: { source: 'youtube', youtubeId: playback.youtubeId },
          };
        }
        if (isSafeApplePreviewUrl(playback?.previewUrl)) {
          return {
            ...track,
            previewUrl: playback.previewUrl,
            playback: { source: 'apple_preview', previewUrl: playback.previewUrl },
          };
        }
      } catch (error) {
        console.error('Discovery playback verification failed:', error.code || error.message);
      }
      return null;
    }));
    results.forEach((track) => {
      if (track && playable.length < targetCount) playable.push(track);
    });
  }

  return playable;
};
