const test = require('node:test');
const assert = require('node:assert/strict');
const { createProviderRequester, getRetryAfterMs, isRetryableProviderError } = require('../services/providerHttp');

const httpError = (status, headers = {}) => Object.assign(new Error(`HTTP ${status}`), {
  response: { status, headers },
});

test('provider requester succeeds on the first attempt with a bounded timeout', async () => {
  const optionsSeen = [];
  const requester = createProviderRequester({
    get: async (_url, options) => { optionsSeen.push(options); return { data: { ok: true } }; },
  });
  const response = await requester.requestProvider('https://provider.invalid/chart', {}, 'Apple Music');
  assert.deepEqual(response.data, { ok: true });
  assert.equal(optionsSeen.length, 1);
  assert.equal(optionsSeen[0].timeout, 7000);
});

test('timeouts and retryable server errors use bounded exponential backoff with jitter', async () => {
  const errors = [Object.assign(new Error('timeout'), { code: 'ETIMEDOUT', request: {} }), httpError(503)];
  const delays = [];
  let calls = 0;
  const requester = createProviderRequester({
    get: async () => {
      calls += 1;
      if (errors.length) throw errors.shift();
      return { data: { ok: true } };
    },
    sleep: async (milliseconds) => delays.push(milliseconds),
    random: () => 0.5,
  });
  const response = await requester.requestProvider('https://provider.invalid/chart', {}, 'Apple Music');
  assert.equal(response.data.ok, true);
  assert.equal(calls, 3);
  assert.deepEqual(delays, [312, 625]);
});

test('HTTP 429 respects Retry-After and permanent 4xx responses are not retried', async () => {
  const delays = [];
  let retryCalls = 0;
  const requester = createProviderRequester({
    get: async () => {
      retryCalls += 1;
      if (retryCalls === 1) throw httpError(429, { 'retry-after': '2' });
      return { data: { ok: true } };
    },
    sleep: async (milliseconds) => delays.push(milliseconds),
  });
  await requester.requestProvider('https://provider.invalid/search', {}, 'iTunes');
  assert.equal(retryCalls, 2);
  assert.deepEqual(delays, [2000]);

  let permanentCalls = 0;
  const permanentRequester = createProviderRequester({
    get: async () => { permanentCalls += 1; throw httpError(404); },
    sleep: async () => assert.fail('Permanent 4xx must not be retried'),
  });
  await assert.rejects(permanentRequester.requestProvider('https://provider.invalid/lookup', {}, 'iTunes'));
  assert.equal(permanentCalls, 1);
  assert.equal(getRetryAfterMs({ 'retry-after': 'Thu, 01 Jan 1970 00:00:03 GMT' }, 1000), 2000);
  assert.equal(isRetryableProviderError(httpError(400), 'iTunes'), false);
  assert.equal(isRetryableProviderError(httpError(408), 'iTunes'), true);

  let timeoutStatusCalls = 0;
  const timeoutStatusRequester = createProviderRequester({
    get: async () => {
      timeoutStatusCalls += 1;
      if (timeoutStatusCalls === 1) throw httpError(408);
      return { data: { ok: true } };
    },
    sleep: async () => {},
    random: () => 0,
  });
  await timeoutStatusRequester.requestProvider('https://provider.invalid/timeout', {}, 'iTunes');
  assert.equal(timeoutStatusCalls, 2);
});

test('provider retries stop at the configured attempt limit', async () => {
  let calls = 0;
  const requester = createProviderRequester({
    get: async () => { calls += 1; throw httpError(502); },
    sleep: async () => {},
    random: () => 0,
  });
  await assert.rejects(requester.requestProvider('https://provider.invalid/chart', {}, 'Apple Music'));
  assert.equal(calls, 3);
});

test('identical provider requests coalesce and distinct requests stay within concurrency limits', async () => {
  let calls = 0;
  let active = 0;
  let maximumActive = 0;
  const requester = createProviderRequester({
    maxConcurrent: 2,
    get: async (_url, options) => {
      calls += 1;
      active += 1;
      maximumActive = Math.max(maximumActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return { data: options.params };
    },
  });

  await Promise.all([
    requester.requestProvider('https://provider.invalid/search', { params: { term: 'same' } }, 'iTunes'),
    requester.requestProvider('https://provider.invalid/search', { params: { term: 'same' } }, 'iTunes'),
  ]);
  assert.equal(calls, 1);

  await Promise.all(Array.from({ length: 8 }, (_, index) => (
    requester.requestProvider('https://provider.invalid/search', { params: { term: `term-${index}` } }, 'iTunes')
  )));
  assert.equal(maximumActive, 2);
});

test('provider request queue has a finite bound under a flood of distinct requests', async () => {
  let releaseFirst;
  const firstRequestGate = new Promise((resolve) => { releaseFirst = resolve; });
  const requester = createProviderRequester({
    maxConcurrent: 1,
    maxQueuedRequests: 1,
    get: async () => {
      await firstRequestGate;
      return { data: { ok: true } };
    },
  });
  const first = requester.requestProvider('https://provider.invalid/search', { params: { term: 'first' } }, 'iTunes');
  await new Promise((resolve) => setImmediate(resolve));
  const queued = requester.requestProvider('https://provider.invalid/search', { params: { term: 'queued' } }, 'iTunes');
  await assert.rejects(
    requester.requestProvider('https://provider.invalid/search', { params: { term: 'overflow' } }, 'iTunes'),
    (error) => error.code === 'PROVIDER_QUEUE_FULL',
  );
  releaseFirst();
  await Promise.all([first, queued]);
});

test('MusicBrainz requests are spaced by the provider rate limit', async () => {
  let clock = 1000;
  const waits = [];
  const requester = createProviderRequester({
    now: () => clock,
    providerIntervals: { MusicBrainz: 1000 },
    sleep: async (milliseconds) => { waits.push(milliseconds); clock += milliseconds; },
    get: async () => ({ data: { ok: true } }),
  });
  await Promise.all([
    requester.requestProvider('https://musicbrainz.org/artist', { params: { id: 'one' } }, 'MusicBrainz'),
    requester.requestProvider('https://musicbrainz.org/artist', { params: { id: 'two' } }, 'MusicBrainz'),
    requester.requestProvider('https://musicbrainz.org/artist', { params: { id: 'three' } }, 'MusicBrainz'),
  ]);
  assert.deepEqual(waits, [1000, 1000]);
});
