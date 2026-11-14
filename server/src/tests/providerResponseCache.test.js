const test = require('node:test');
const assert = require('node:assert/strict');
const ProviderResponseCache = require('../services/providerResponseCache');

test('provider response cache returns fresh copies, expires by key, and bounds entry count', () => {
  let now = 1000;
  const cache = new ProviderResponseCache({ maxEntries: 2, now: () => now });
  cache.set('search:us:one', [{ id: 1 }], { ttlMs: 10, staleIfErrorMs: 20 });
  const fresh = cache.getFresh('search:us:one');
  assert.deepEqual(fresh.value, [{ id: 1 }]);
  fresh.value[0].id = 99;
  assert.deepEqual(cache.getFresh('search:us:one').value, [{ id: 1 }]);
  assert.equal(cache.getFresh('search:us:two'), null);

  cache.set('search:ca:one', [{ id: 2 }], { ttlMs: 10, staleIfErrorMs: 20 });
  cache.set('search:us:three', [{ id: 3 }], { ttlMs: 10, staleIfErrorMs: 20 });
  assert.equal(cache.entries.size, 2);
  assert.equal(cache.getFresh('search:us:one'), null);

  now = 1031;
  assert.equal(cache.getStale('search:ca:one'), null);
});

test('cache serves only a valid stale success on transient errors, and never caches failures', async () => {
  let now = 1000;
  const cache = new ProviderResponseCache({ maxEntries: 10, now: () => now });
  const key = 'chart:us';
  let calls = 0;
  const initial = await cache.getOrLoad(key, {
    ttlMs: 10,
    staleIfErrorMs: 100,
    load: async () => { calls += 1; return [{ title: 'Provider result' }]; },
  });
  assert.equal(initial.source, 'provider');
  now = 1011;
  const fallback = await cache.getOrLoad(key, {
    ttlMs: 10,
    staleIfErrorMs: 100,
    load: async () => { calls += 1; throw Object.assign(new Error('timeout'), { isTransientProviderFailure: true }); },
    isTransient: (error) => error.isTransientProviderFailure,
  });
  assert.equal(fallback.source, 'stale-cache');
  assert.deepEqual(fallback.value, [{ title: 'Provider result' }]);
  assert.equal(calls, 2);

  const noCache = new ProviderResponseCache({ now: () => now });
  await assert.rejects(noCache.getOrLoad('empty', {
    ttlMs: 10,
    staleIfErrorMs: 100,
    load: async () => { throw Object.assign(new Error('timeout'), { isTransientProviderFailure: true }); },
    isTransient: (error) => error.isTransientProviderFailure,
  }));
  assert.equal(noCache.entries.size, 0);
});

test('cache request coalescing runs one loader for concurrent identical keys', async () => {
  const cache = new ProviderResponseCache();
  let calls = 0;
  const load = () => new Promise((resolve) => {
    calls += 1;
    setTimeout(() => resolve([{ title: 'Cached provider result' }]), 10);
  });
  const results = await Promise.all(Array.from({ length: 5 }, () => cache.getOrLoad('same-key', { ttlMs: 1000, load })));
  assert.equal(calls, 1);
  assert.deepEqual(results.map((result) => result.source), Array(5).fill('provider'));
});
