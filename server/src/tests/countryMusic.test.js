const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const countryMusicService = require('../services/countryMusicService');
const musicService = require('../services/musicService');
const previewUrl = 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview-test.m4a';

test('country discovery includes only tracks with an exact verified artist origin', async () => {
  const originalAxiosGet = axios.get;
  const originalResolvePlayableTracks = musicService.resolvePlayableTracks;
  countryMusicService.clearCache();
  musicService.resolvePlayableTracks = async (tracks) => tracks;
  axios.get = async (url, options) => {
    if (url.includes('musicbrainz.org')) {
      return {
        data: {
          artists: [
            { id: 'ke-artist', name: 'Kenya Artist', country: 'KE' },
            { id: 'unknown-artist', name: 'Unknown Artist' },
            { id: 'ng-artist', name: 'Nigeria Artist', country: 'NG' },
          ],
        },
      };
    }
    const term = options.params.term;
    return {
      data: {
        results: term === 'Kenya Artist'
          ? [
            { trackId: 1, trackName: 'Solo', artistName: 'Kenya Artist', previewUrl },
            { trackId: 2, trackName: 'Collaboration', artistName: 'Kenya Artist & Guest', previewUrl },
          ]
          : [],
      },
    };
  };

  try {
    const result = await countryMusicService.getCountryTracks('KE', { pageSize: 3 });
    assert.deepEqual(result.tracks.map((track) => track.title), ['Solo', 'Collaboration']);
    assert.deepEqual(result.tracks.map((track) => track.originCountry), ['KE', 'KE']);
    assert.deepEqual(result.tracks[1].verifiedOriginArtists, ['Kenya Artist']);
  } finally {
    axios.get = originalAxiosGet;
    musicService.resolvePlayableTracks = originalResolvePlayableTracks;
    countryMusicService.clearCache();
  }
});

test('country discovery changes results for a different verified country', async () => {
  const originalAxiosGet = axios.get;
  const originalResolvePlayableTracks = musicService.resolvePlayableTracks;
  countryMusicService.clearCache();
  musicService.resolvePlayableTracks = async (tracks) => tracks;
  axios.get = async (url, options) => {
    if (url.includes('musicbrainz.org')) {
      return { data: { artists: [{ id: options.params.query.includes('NG') ? 'ng' : 'ke', name: options.params.query.includes('NG') ? 'Nigeria Artist' : 'Kenya Artist', country: options.params.query.includes('NG') ? 'NG' : 'KE' }] } };
    }
    return {
      data: {
        results: [{
          trackId: options.params.term === 'Nigeria Artist' ? 2 : 1,
          trackName: options.params.term,
          artistName: options.params.term,
          previewUrl,
        }],
      },
    };
  };

  try {
    const kenya = await countryMusicService.getCountryTracks('KE', { pageSize: 1 });
    const nigeria = await countryMusicService.getCountryTracks('NG', { pageSize: 1 });
    assert.equal(kenya.tracks[0].originCountry, 'KE');
    assert.equal(nigeria.tracks[0].originCountry, 'NG');
  } finally {
    axios.get = originalAxiosGet;
    musicService.resolvePlayableTracks = originalResolvePlayableTracks;
    countryMusicService.clearCache();
  }
});

test('Wikidata country-of-origin and alias evidence enriches artists missing MusicBrainz country fields', async () => {
  const originalAxiosGet = axios.get;
  const artistId = '123e4567-e89b-12d3-a456-426614174000';
  countryMusicService.clearCache();
  musicService.clearProviderResponseCache();
  axios.get = async (url, options) => {
    if (url.includes('musicbrainz.org')) {
      return { data: { artists: [{ id: artistId, name: 'Main Artist' }] } };
    }
    if (url.includes('wikidata.org')) {
      assert.match(options.params.query, /PREFIX wdt:/);
      assert.match(options.params.query, /wdt:P495/);
      const isIdEnrichmentQuery = options.params.query.includes('VALUES ?mbid');
      return { data: { results: { bindings: isIdEnrichmentQuery ? [
        { mbid: { value: artistId }, countryCode: { value: 'MX' }, alias: { value: 'Alias Artist' } },
      ] : [
        { mbid: { value: artistId }, countryCode: { value: 'MX' }, artistLabel: { value: 'Main Artist' }, alias: { value: 'Alias Artist' } },
      ] } } };
    }
    const term = options.params.term;
    return { data: { results: term === 'Alias Artist' ? [{
      trackId: 9001,
      trackName: 'Provider track',
      artistName: 'Alias Artist feat. Guest Artist',
      primaryGenreName: 'Pop',
      previewUrl,
    }] : [] } };
  };

  try {
    const result = await countryMusicService.getCountryTracks('MX', { pageSize: 1 });
    assert.equal(result.tracks.length, 1);
    assert.equal(result.tracks[0].originCountry, 'MX');
    assert.deepEqual(result.tracks[0].verifiedOriginArtists, ['Main Artist']);
    assert.equal(result.tracks[0].originMetadataSources.some((source) => source.includes('Wikidata')), true);
    assert.equal(result.originCoverage.verifiedArtists, 1);
  } finally {
    axios.get = originalAxiosGet;
    countryMusicService.clearCache();
    musicService.clearProviderResponseCache();
  }
});

test('conflicting MusicBrainz and Wikidata origin records are excluded rather than choosing one', async () => {
  const originalAxiosGet = axios.get;
  const artistId = '123e4567-e89b-12d3-a456-426614174088';
  countryMusicService.clearCache();
  axios.get = async (url) => {
    if (url.includes('wikidata.org')) {
      return { data: { results: { bindings: [
        { mbid: { value: artistId }, countryCode: { value: 'NG' } },
      ] } } };
    }
    throw new Error(`Unexpected provider URL ${url}`);
  };
  try {
    const result = await countryMusicService.verifyArtistOrigins([
      { id: artistId, name: 'Conflicted Artist', country: 'KE', aliases: [] },
    ], 'KE');
    assert.deepEqual(result.verified, []);
    assert.equal(result.conflicting, 1);
    assert.equal(result.unknown, 0);
  } finally {
    axios.get = originalAxiosGet;
    countryMusicService.clearCache();
  }
});

test('country plus genre filters real provider genres without requiring a playable source', async () => {
  const originalAxiosGet = axios.get;
  const originalResolvePlayableTracks = musicService.resolvePlayableTracks;
  countryMusicService.clearCache();
  musicService.clearProviderResponseCache();
  musicService.resolvePlayableTracks = async () => {
    assert.fail('Discovery must not require successful playback resolution');
  };
  axios.get = async (url, options) => {
    if (url.includes('musicbrainz.org')) {
      return { data: { artists: [{ id: 'nigerian-artist', name: 'Nigeria Artist', country: 'NG' }] } };
    }
    if (url.includes('wikidata.org')) return { data: { results: { bindings: [] } } };
    return { data: { results: [
      { trackId: 91, trackName: 'Provider Pop track', artistName: 'Nigeria Artist', primaryGenreName: 'Pop' },
      { trackId: 92, trackName: 'Provider Afrobeats track', artistName: 'Nigeria Artist feat. Guest', primaryGenreName: 'Afrobeats' },
    ] } };
  };
  try {
    const result = await countryMusicService.getCountryTracks('NG', { genreId: 'afrobeats', pageSize: 3 });
    assert.deepEqual(result.tracks.map((track) => track.title), ['Provider Afrobeats track']);
    assert.equal(result.tracks[0].originCountry, 'NG');
    assert.equal(result.tracks[0].previewUrl, null);
  } finally {
    axios.get = originalAxiosGet;
    musicService.resolvePlayableTracks = originalResolvePlayableTracks;
    countryMusicService.clearCache();
    musicService.clearProviderResponseCache();
  }
});

test('artists with unknown origins are not assigned a country by name or genre', async () => {
  const originalAxiosGet = axios.get;
  countryMusicService.clearCache();
  musicService.clearProviderResponseCache();
  let iTunesSearchCalls = 0;
  axios.get = async (url) => {
    if (url.includes('musicbrainz.org')) return { data: { artists: [{ id: 'unknown-origin-id', name: 'Somali Sounding Name' }] } };
    if (url.includes('wikidata.org')) return { data: { results: { bindings: [] } } };
    iTunesSearchCalls += 1;
    return { data: { results: [{ trackId: 777, trackName: 'A song', artistName: 'Somali Sounding Name', primaryGenreName: 'Traditional' }] } };
  };
  try {
    const result = await countryMusicService.getCountryTracks('SO', { pageSize: 1 });
    assert.deepEqual(result.tracks, []);
    assert.equal(result.originCoverage.verifiedArtists, 0);
    assert.equal(result.originCoverage.unknownArtists, 1);
    assert.equal(iTunesSearchCalls, 0);
  } finally {
    axios.get = originalAxiosGet;
    countryMusicService.clearCache();
    musicService.clearProviderResponseCache();
  }
});

test('country discovery falls back to Deezer search when the iTunes storefront is blocked', async () => {
  const originalAxiosGet = axios.get;
  countryMusicService.clearCache();
  musicService.clearProviderResponseCache();
  axios.get = async (url) => {
    if (url.includes('musicbrainz.org')) {
      return { data: { artists: [{ id: '123e4567-e89b-12d3-a456-426614174099', name: 'Kenyan Artist', country: 'KE' }] } };
    }
    if (url.includes('wikidata.org')) return { data: { results: { bindings: [] } } };
    if (url.includes('itunes.apple.com')) {
      const error = new Error('Forbidden');
      error.response = { status: 403 };
      throw error;
    }
    if (url.includes('api.deezer.com/search')) {
      return { data: { data: [{
        id: 881,
        title: 'Verified Deezer result',
        rank: 999,
        readable: false,
        artist: { id: 55, name: 'Guest Artist' },
        contributors: [{ id: 56, name: 'Kenyan Artist' }, { id: 55, name: 'Guest Artist' }],
        album: { id: 71, title: 'Album', cover: 'https://api.deezer.com/cover.jpg' },
        link: 'https://www.deezer.com/track/881',
      }] } };
    }
    throw new Error(`Unexpected provider URL ${url}`);
  };

  try {
    const result = await countryMusicService.getCountryTracks('KE', { pageSize: 1 });
    assert.equal(result.tracks.length, 1);
    assert.equal(result.tracks[0].title, 'Verified Deezer result');
    assert.equal(result.tracks[0].originCountry, 'KE');
    assert.deepEqual(result.tracks[0].verifiedOriginArtists, ['Kenyan Artist']);
    assert.equal(result.tracks[0].catalogCountry, 'GLOBAL');
    assert.equal(result.tracks[0].trackId, null);
    assert.equal(result.tracks[0].rankingMode, 'provider-search');
    assert.equal(result.tracks[0].rankingSource, 'Deezer Search result order; not a chart position');
  } finally {
    axios.get = originalAxiosGet;
    countryMusicService.clearCache();
    musicService.clearProviderResponseCache();
  }
});
