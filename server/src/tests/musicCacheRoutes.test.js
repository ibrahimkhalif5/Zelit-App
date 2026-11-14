const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const app = require('../app');
const musicService = require('../services/musicService');

const providerTrack = (trackId, title) => ({
  trackId,
  trackName: title,
  artistName: 'Cache test artist',
});

test('music routes preserve payloads, mark cache sources, and serve stale data only on transient failure', async (t) => {
  const originalAxiosGet = axios.get;
  musicService.clearProviderResponseCache();
  let failChart = false;
  let chartCalls = 0;
  let searchCalls = 0;
  axios.get = async (url, options) => {
    if (url.includes('api.deezer.com/chart')) {
      chartCalls += 1;
      if (failChart) throw { response: { status: 503, headers: {} }, code: 'ERR_BAD_RESPONSE' };
      return {
        data: {
          data: [{
            id: '123456',
            title: 'Chart song',
            artist: { id: 'chart-artist', name: 'Chart artist' },
            album: { id: 'chart-album', title: 'Chart album', cover_xl: 'https://example.com/art.jpg' },
          }],
        },
      };
    }
    if (url.includes('itunes.apple.com') && options.params.term === 'Chart artist Chart song') {
      return {
        data: {
          results: [{
            trackId: 123456,
            trackName: 'Chart song',
            artistName: 'Chart artist',
            previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview-test.m4a',
          }],
        },
      };
    }
    if (['Alpha', 'Beta', 'Permanent failure', 'No cache failure'].includes(options.params.term)) {
      searchCalls += 1;
    }
    if (options.params.term === 'Permanent failure') throw { response: { status: 404, headers: {} }, code: 'ERR_BAD_REQUEST' };
    if (options.params.term === 'No cache failure') throw { response: { status: 503, headers: {} }, code: 'ERR_BAD_RESPONSE' };
    return { data: { results: [providerTrack(options.params.term === 'Alpha' ? 111 : 222, `${options.params.term} song`)] } };
  };

  const server = await new Promise((resolve) => {
    const activeServer = app.listen(0, () => resolve(activeServer));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    axios.get = originalAxiosGet;
    musicService.clearProviderResponseCache();
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });

  const freshResponse = await fetch(`${base}/api/music/new-releases`);
  const freshChart = await freshResponse.json();
  assert.equal(freshResponse.status, 200);
  assert.equal(freshResponse.headers.get('x-music-data-source'), 'provider');
  assert.equal(Array.isArray(freshChart), true);
  assert.equal(Object.hasOwn(freshChart, 'cacheMetadata'), false);

  const cachedResponse = await fetch(`${base}/api/music/new-releases`);
  assert.equal(cachedResponse.status, 200);
  assert.equal(cachedResponse.headers.get('x-music-data-source'), 'cache');
  assert.equal(chartCalls, 1);

  failChart = true;
  const staleResponse = await fetch(`${base}/api/music/new-releases`, { headers: { 'Cache-Control': 'no-cache' } });
  const staleChart = await staleResponse.json();
  assert.equal(staleResponse.status, 200);
  assert.equal(staleResponse.headers.get('x-music-data-source'), 'stale-cache');
  assert.equal(staleChart[0].title, 'Chart song');
  assert.equal(chartCalls, 4, 'manual refresh stops after three bounded provider attempts');

  const alpha = await fetch(`${base}/api/music/search?q=Alpha`);
  const alphaRows = await alpha.json();
  const beta = await fetch(`${base}/api/music/search?q=Beta`);
  const betaRows = await beta.json();
  const cachedAlpha = await fetch(`${base}/api/music/search?q=Alpha`);
  assert.equal(alphaRows[0].title, 'Alpha song');
  assert.equal(betaRows[0].title, 'Beta song');
  assert.equal(cachedAlpha.headers.get('x-music-data-source'), 'cache');
  assert.equal(searchCalls, 2, 'distinct queries do not share cached provider results');

  const permanentFailure = await fetch(`${base}/api/music/search?q=${encodeURIComponent('Permanent failure')}`);
  assert.equal(permanentFailure.status, 502);
  assert.equal(searchCalls, 3, 'permanent 4xx errors are not retried');

  const noCacheFailure = await fetch(`${base}/api/music/search?q=${encodeURIComponent('No cache failure')}`);
  assert.equal(noCacheFailure.status, 503);
  assert.equal((await noCacheFailure.json()).code, 'ITUNES_SEARCH_UNAVAILABLE');
  assert.equal(searchCalls, 6, 'uncached transient failure uses only three provider attempts');
});
