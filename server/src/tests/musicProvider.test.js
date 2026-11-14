const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const musicService = require('../services/musicService');
const TrackCache = require('../models/TrackCache');
const {
  isPublicEmbeddableVideo,
  isSafeApplePreviewUrl,
  scoreYouTubeCandidate,
  parseIsoDurationSeconds,
  getOfficialChannelPreference,
} = require('../services/musicMatching');
const { mapAppleFailure, mapYouTubeFailure } = require('../services/providerErrors');

test('YouTube matching accepts a title/artist match and rejects unrelated candidates', () => {
  const track = { title: "Choosin' Texas", artist: 'Ella Langley' };
  assert.notEqual(scoreYouTubeCandidate(track, {
    title: "Ella Langley - Choosin' Texas (Official Audio)",
    channelTitle: 'Ella Langley',
  }), null);
  assert.equal(scoreYouTubeCandidate(track, {
    title: 'Texas Country Mix 2026',
    channelTitle: 'Country Music Mixes',
  }), null);
});

test('video validation rejects unavailable and non-embeddable results', () => {
  assert.equal(isPublicEmbeddableVideo({ status: { privacyStatus: 'public', embeddable: true } }), true);
  assert.equal(isPublicEmbeddableVideo({ status: { privacyStatus: 'private', embeddable: true } }), false);
  assert.equal(isPublicEmbeddableVideo({ status: { privacyStatus: 'public', embeddable: false } }), false);
  assert.equal(isPublicEmbeddableVideo({
    status: { privacyStatus: 'public', embeddable: true },
    contentDetails: { regionRestriction: { blocked: ['US'] } },
  }), false);
});

test('video duration parsing and channel ranking support full-length matching', () => {
  assert.equal(parseIsoDurationSeconds('PT3M42S'), 222);
  assert.equal(parseIsoDurationSeconds('PT1H2M'), 3720);
  assert.equal(parseIsoDurationSeconds('PT30S'), 30);
  assert.equal(parseIsoDurationSeconds('P1D'), null);
  assert.ok(getOfficialChannelPreference('Example Artist', { channelTitle: 'Example Artist' })
    > getOfficialChannelPreference('Example Artist', { channelTitle: 'Random Covers' }));
  assert.ok(getOfficialChannelPreference('Example Artist', { channelTitle: 'Example Artist - Topic' }) > 0);
});

test('only HTTPS Apple preview URLs are accepted as playback fallbacks', () => {
  assert.equal(isSafeApplePreviewUrl('https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview123.m4a'), true);
  assert.equal(isSafeApplePreviewUrl('https://example.com/AudioPreview123.m4a'), false);
  assert.equal(isSafeApplePreviewUrl('http://audio-ssl.itunes.apple.com/AudioPreview123.m4a'), false);
  assert.equal(isSafeApplePreviewUrl('javascript:alert(1)'), false);
});

test('resolver uses a provider-supplied preview when the YouTube key is missing', async () => {
  const previousKey = process.env.YOUTUBE_API_KEY;
  delete process.env.YOUTUBE_API_KEY;
  try {
    const previewUrl = 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview123.m4a';
    const result = await musicService.resolveTrack({
      spotifyId: 'itunes-123',
      title: 'Provider track',
      artist: 'Provider artist',
      previewUrl,
    });
    assert.deepEqual(result, {
      source: null,
      previewUrl,
      isPreview: true,
      fullPlaybackUnavailable: true,
      fallbackMessage: 'YouTube API credentials are not configured. Full-length playback is unavailable.',
    });
  } finally {
    if (previousKey === undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY = previousKey;
  }
});

test('resolver gives a specific configuration error when neither YouTube nor preview is available', async () => {
  const previousKey = process.env.YOUTUBE_API_KEY;
  delete process.env.YOUTUBE_API_KEY;
  try {
    await assert.rejects(
      musicService.resolveTrack({ spotifyId: 'catalog-without-id', title: 'Unavailable track', artist: 'Unavailable artist' }),
      (error) => error.statusCode === 503 && error.code === 'YOUTUBE_API_KEY_MISSING',
    );
  } finally {
    if (previousKey === undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY = previousKey;
  }
});

test('resolver selects a duration-matched full video rather than a 30-second result', async () => {
  const previousKey = process.env.YOUTUBE_API_KEY;
  const originalAxiosGet = axios.get;
  const originalFindOne = TrackCache.findOne;
  const originalCacheWrite = TrackCache.findOneAndUpdate;
  process.env.YOUTUBE_API_KEY = 'unit-test-key';
  TrackCache.findOne = async () => null;
  TrackCache.findOneAndUpdate = async () => null;
  axios.get = async (url, options) => {
    if (url.includes('/search')) {
      return { data: { items: [
        { id: { videoId: 'short-result' }, snippet: { title: 'Example Artist - Example Song', channelTitle: 'Example Artist' } },
        { id: { videoId: 'full-result' }, snippet: { title: 'Example Artist - Example Song (Official Audio)', channelTitle: 'Example Artist' } },
      ] } };
    }
    const ids = options.params.id.split(',');
    return { data: { items: ids.map((id) => ({
      id,
      snippet: { title: 'Example Artist - Example Song (Official Audio)', channelTitle: 'Example Artist' },
      status: { privacyStatus: 'public', embeddable: true },
      contentDetails: { duration: id === 'short-result' ? 'PT30S' : 'PT3M42S' },
    })) } };
  };
  try {
    const result = await musicService.resolveTrack({
      spotifyId: 'itunes-full-length-test',
      title: 'Example Song',
      artist: 'Example Artist',
      durationMs: 222000,
    });
    assert.equal(result.source, 'youtube');
    assert.equal(result.youtubeId, 'full-result');
    assert.equal(result.durationSeconds, 222);
    assert.equal(result.isPreview, false);
  } finally {
    axios.get = originalAxiosGet;
    TrackCache.findOne = originalFindOne;
    TrackCache.findOneAndUpdate = originalCacheWrite;
    if (previousKey === undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY = previousKey;
  }
});

test('resolver offers a preview rather than selecting an undersized video', async () => {
  const previousKey = process.env.YOUTUBE_API_KEY;
  const originalAxiosGet = axios.get;
  const originalFindOne = TrackCache.findOne;
  const previewUrl = 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview123.m4a';
  process.env.YOUTUBE_API_KEY = 'unit-test-key';
  TrackCache.findOne = async () => null;
  axios.get = async (url) => url.includes('/search')
    ? { data: { items: [{ id: { videoId: 'short-preview' }, snippet: { title: 'Example Artist - Example Song', channelTitle: 'Example Artist' } }] } }
    : { data: { items: [{
      id: 'short-preview',
      snippet: { title: 'Example Artist - Example Song', channelTitle: 'Example Artist' },
      status: { privacyStatus: 'public', embeddable: true },
      contentDetails: { duration: 'PT30S' },
    }] } };
  try {
    const result = await musicService.resolveTrack({
      spotifyId: 'itunes-short-video-test',
      title: 'Example Song',
      artist: 'Example Artist',
      durationMs: 222000,
      previewUrl,
    });
    assert.equal(result.source, null);
    assert.equal(result.fullPlaybackUnavailable, true);
    assert.equal(result.previewUrl, previewUrl);
  } finally {
    axios.get = originalAxiosGet;
    TrackCache.findOne = originalFindOne;
    if (previousKey === undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY = previousKey;
  }
});

test('discovery keeps a validated catalog preview without requiring YouTube resolution', async () => {
  const previewUrl = 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview123.m4a';
  const tracks = await musicService.resolvePlayableTracks([{
    spotifyId: 'itunes-preview-discovery-test',
    title: 'Preview song',
    artist: 'Preview artist',
    previewUrl,
  }], 1);
  assert.equal(tracks.length, 1);
  assert.deepEqual(tracks[0].playback, { source: 'apple_preview', previewUrl });
});

test('resolver prefers a validated direct audio source before provider lookup', async () => {
  const result = await musicService.resolveTrack({
    spotifyId: 'authorized-mp3-test',
    title: 'Authorized song',
    artist: 'Authorized artist',
    directAudioUrl: 'https://cdn.example.test/song.mp3',
    directAudioFormat: 'mp3',
  });
  assert.deepEqual(result, {
    source: 'direct_audio',
    audioUrl: 'https://cdn.example.test/song.mp3',
    audioFormat: 'mp3',
    isPreview: false,
  });
});

test('chart responses are cached, and a transient refresh failure serves only the prior valid chart', async () => {
  const originalAxiosGet = axios.get;
  musicService.clearProviderResponseCache();
  let shouldFail = false;
  let chartCalls = 0;
  axios.get = async (url) => {
    if (url.includes('itunes.apple.com')) {
      return {
        data: {
          results: [{
            trackId: 987654321,
            trackName: 'Live provider song',
            artistName: 'Catalog artist',
            previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview-test.m4a',
          }],
        },
      };
    }
    chartCalls += 1;
    if (shouldFail) throw { response: { status: 503, headers: {} }, code: 'ERR_BAD_RESPONSE' };
    return {
      data: {
        data: [{
          id: 'deezer-1',
          title: 'Live provider song',
          artist: { id: 'artist-1', name: 'Catalog artist' },
          album: { id: 'album-1', title: 'Album', cover_xl: 'https://example.com/art.jpg' },
        }],
      },
    };
  };
  const originalResolvePlayableTracks = musicService.resolvePlayableTracks;
  musicService.resolvePlayableTracks = async (tracks) => tracks;
  try {
    const initial = await musicService.getTrendingTracks();
    assert.equal(musicService.getResponseMetadata(initial).source, 'provider');
    shouldFail = true;
    const stale = await musicService.getTrendingTracks({ forceRefresh: true });
    assert.equal(chartCalls, 4, 'a manual refresh is bounded to three provider attempts');
    assert.equal(musicService.getResponseMetadata(stale).source, 'stale-cache');
    assert.equal(stale[0].title, 'Live provider song');
  } finally {
    axios.get = originalAxiosGet;
    musicService.resolvePlayableTracks = originalResolvePlayableTracks;
    musicService.clearProviderResponseCache();
  }
});

test('iTunes search caches successful results by query so distinct searches cannot collide', async () => {
  const originalAxiosGet = axios.get;
  musicService.clearProviderResponseCache();
  let calls = 0;
  axios.get = async (_url, options) => {
    calls += 1;
    const term = options.params.term;
    return { data: { results: [{ trackId: term === 'Alpha' ? 111 : 222, trackName: `${term} song`, artistName: 'Catalog artist' }] } };
  };
  try {
    const alpha = await musicService.searchTracks('Alpha');
    const beta = await musicService.searchTracks('Beta');
    const cachedAlpha = await musicService.searchTracks('Alpha');
    assert.equal(calls, 2);
    assert.equal(alpha[0].title, 'Alpha song');
    assert.equal(beta[0].title, 'Beta song');
    assert.equal(cachedAlpha[0].title, 'Alpha song');
    assert.equal(musicService.getResponseMetadata(cachedAlpha).source, 'cache');
  } finally {
    axios.get = originalAxiosGet;
    musicService.clearProviderResponseCache();
  }
});

test('provider errors map quota, credential and timeout failures to actionable API errors', () => {
  const quota = mapYouTubeFailure({
    response: { status: 403, data: { error: { errors: [{ reason: 'quotaExceeded' }] } } },
  });
  const invalidKey = mapYouTubeFailure({
    response: { status: 403, data: { error: { errors: [{ reason: 'keyInvalid' }] } } },
  });
  const timeout = mapAppleFailure({ code: 'ETIMEDOUT' }, 'Apple Music', {
    rateLimited: 'APPLE_RATE_LIMITED',
    timeout: 'APPLE_CHART_TIMEOUT',
    unavailable: 'APPLE_CHART_UNAVAILABLE',
    failed: 'APPLE_CHART_FAILED',
  });

  assert.equal(quota.statusCode, 503);
  assert.equal(quota.code, 'YOUTUBE_QUOTA_EXCEEDED');
  assert.equal(invalidKey.code, 'YOUTUBE_API_KEY_INVALID');
  assert.equal(timeout.statusCode, 504);
  assert.equal(timeout.code, 'APPLE_CHART_TIMEOUT');
  assert.equal(timeout.isTransientProviderFailure, true);
  const notFound = mapAppleFailure({ response: { status: 404 } }, 'iTunes Lookup', {
    rateLimited: 'ITUNES_RATE_LIMITED',
    timeout: 'ITUNES_LOOKUP_TIMEOUT',
    unavailable: 'ITUNES_LOOKUP_UNAVAILABLE',
    failed: 'ITUNES_LOOKUP_FAILED',
  });
  assert.equal(notFound.isTransientProviderFailure, false);
});
