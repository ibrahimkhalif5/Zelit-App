const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const musicService = require('../services/musicService');

test('worldwide genre discovery preserves global chart rank and fills from provider genre metadata', async () => {
  const originalAxiosGet = axios.get;
  musicService.clearProviderResponseCache();
  axios.get = async (url, options) => {
    if (url.includes('/chart/132/tracks')) {
      return { data: { data: [{
        id: 100,
        title: 'Chart pop hit',
        rank: 987654,
        duration: 200,
        artist: { id: 10, name: 'Chart artist' },
        album: { id: 20, title: 'Chart album' },
      }] } };
    }
    const term = options.params.term;
    if (term === 'Chart artist Chart pop hit') {
      return { data: { results: [{ trackId: 1000, trackName: 'Chart pop hit', artistName: 'Chart artist', primaryGenreName: 'Pop' }] } };
    }
    if (term.toLowerCase() === 'pop') {
      const code = options.params.country.toUpperCase();
      return { data: { results: [{ trackId: 2000 + ['US', 'GB', 'NG'].indexOf(code), trackName: `${code} pop`, artistName: `${code} artist`, primaryGenreName: 'Pop' }] } };
    }
    return { data: { results: [] } };
  };
  try {
    const result = await musicService.getGenreTracks('pop', { pageSize: 2 });
    assert.equal(result.genre, 'pop');
    assert.equal(result.ranking.mode, 'global-chart-plus-catalog');
    assert.equal(result.tracks[0].title, 'Chart pop hit');
    assert.equal(result.tracks[0].chartRank, 1);
    assert.equal(result.tracks[0].providerRank, 987654);
    assert.equal(result.tracks[1].genre, 'Pop');
    assert.equal(result.tracks[1].genreMatchSource, 'itunes-genre-metadata');
  } finally {
    axios.get = originalAxiosGet;
    musicService.clearProviderResponseCache();
  }
});

test('genre-only discovery uses actual catalog genre labels, not titles or regional chart placement', async () => {
  const originalAxiosGet = axios.get;
  musicService.clearProviderResponseCache();
  axios.get = async (_url, options) => {
    const term = options.params.term.toLowerCase();
    const market = options.params.country.toUpperCase();
    if (term === 'gospel' && market === 'NG') {
      return { data: { results: [{ trackId: 5001, trackName: 'A gospel-titled result', artistName: 'Catalog artist', primaryGenreName: 'Christian & Gospel' }] } };
    }
    if (term.includes('christian') && market === 'NG') {
      return { data: { results: [{ trackId: 5002, trackName: 'Nigerian gospel', artistName: 'Catalog artist', primaryGenreName: 'Christian & Gospel' }] } };
    }
    return { data: { results: [{ trackId: 6000 + market.length, trackName: 'A song titled Gospel', artistName: 'Unrelated artist', primaryGenreName: 'Pop' }] } };
  };
  try {
    const result = await musicService.getGenreTracks('gospel', { pageSize: 12 });
    assert.equal(result.ranking.mode, 'catalog-relevance');
    assert.ok(result.tracks.every((track) => ['Christian & Gospel', 'Gospel'].includes(track.genre)));
    assert.equal(result.tracks.some((track) => track.genre === 'Pop'), false);
  } finally {
    axios.get = originalAxiosGet;
    musicService.clearProviderResponseCache();
  }
});

test('catalog-only genre pagination fetches more exact metadata matches for later pages', async () => {
  const originalAxiosGet = axios.get;
  const marketsRequested = [];
  musicService.clearProviderResponseCache();
  axios.get = async (_url, options) => {
    const market = options.params.country.toUpperCase();
    marketsRequested.push(market);
    const marketOffset = market === 'US' ? 0 : 1000;
    return { data: { results: Array.from({ length: 25 }, (_, index) => ({
      trackId: marketOffset + index + 1,
      trackName: `${market} gospel ${index + 1}`,
      artistName: `${market} artist ${index + 1}`,
      primaryGenreName: 'Christian & Gospel',
    })) } };
  };
  try {
    const firstPage = await musicService.getGenreTracks('gospel', { page: 1, pageSize: 12 });
    const secondPage = await musicService.getGenreTracks('gospel', { page: 2, pageSize: 12 });
    const thirdPage = await musicService.getGenreTracks('gospel', { page: 3, pageSize: 12 });
    assert.equal(firstPage.tracks.length, 12);
    assert.equal(secondPage.tracks.length, 12);
    assert.equal(firstPage.tracks[0].title, 'US gospel 1');
    assert.equal(secondPage.tracks[0].title, 'US gospel 13');
    assert.equal(thirdPage.tracks[0].title, 'US gospel 25');
    assert.equal(firstPage.hasMore, true);
    assert.equal(secondPage.hasMore, true);
    assert.ok(marketsRequested.includes('GB'), 'later pages should search another storefront when needed');
  } finally {
    axios.get = originalAxiosGet;
    musicService.clearProviderResponseCache();
  }
});

test('a Deezer parent-category chart cannot masquerade as an exact genre match when iTunes is unavailable', async () => {
  const originalAxiosGet = axios.get;
  musicService.clearProviderResponseCache();
  axios.get = async (url) => {
    if (url.includes('/chart/169/tracks')) {
      return { data: { data: [{
        id: 9169,
        title: 'Soul and funk chart candidate',
        artist: { id: 169, name: 'Chart artist' },
        album: { id: 9169, title: 'Chart album' },
      }] } };
    }
    const error = new Error('Forbidden');
    error.response = { status: 403 };
    throw error;
  };
  try {
    await assert.rejects(
      musicService.getGenreTracks('soul', { pageSize: 3 }),
      (error) => error.code === 'ITUNES_SEARCH_FAILED',
    );
  } finally {
    axios.get = originalAxiosGet;
    musicService.clearProviderResponseCache();
  }
});
