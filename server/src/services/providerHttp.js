const axios = require('axios');

const DEFAULT_TIMEOUT_MS = 7000;
const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_MAX_CONCURRENT = 6;
const MAX_BACKOFF_MS = 2000;
const MAX_RETRY_AFTER_MS = 10_000;
const NETWORK_ERROR_CODES = new Set([
  'ECONNABORTED', 'ETIMEDOUT', 'ERR_NETWORK', 'ECONNRESET', 'EAI_AGAIN', 'ENOTFOUND',
]);

const getYouTubeReason = (error) => error.response?.data?.error?.errors?.[0]?.reason || null;

const stableParams = (params = {}) => Object.entries(params)
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([key, value]) => [key, value]);

const getRetryAfterMs = (headers, now = Date.now()) => {
  const raw = typeof headers?.get === 'function'
    ? headers.get('retry-after')
    : headers?.['retry-after'] || headers?.['Retry-After'];
  if (raw === undefined || raw === null || raw === '') return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(raw);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
};

const isRetryableProviderError = (error, provider) => {
  const status = error.response?.status;
  if (status === 429) {
    return provider !== 'YouTube' || !['quotaExceeded', 'dailyLimitExceeded'].includes(getYouTubeReason(error));
  }
  if (status === 408) return true;
  if (status >= 400 && status < 500) return false;
  if (status >= 500 && status <= 599) return status !== 501;
  return NETWORK_ERROR_CODES.has(error.code) || (!status && Boolean(error.request));
};

const createProviderRequester = ({
  get = (...args) => axios.get(...args),
  sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  random = Math.random,
  now = Date.now,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  maxConcurrent = DEFAULT_MAX_CONCURRENT,
  maxQueuedRequests = 60,
  providerIntervals = { MusicBrainz: 1000 },
} = {}) => {
  const inFlight = new Map();
  const waiters = [];
  const providerTails = new Map();
  const providerNextStart = new Map();
  let activeRequests = 0;

  const acquireSlot = () => new Promise((resolve) => {
    if (activeRequests < maxConcurrent) {
      activeRequests += 1;
      resolve();
      return;
    }
    if (waiters.length >= maxQueuedRequests) {
      const error = new Error('Provider request queue is full');
      error.code = 'PROVIDER_QUEUE_FULL';
      throw error;
    }
    waiters.push(resolve);
  });

  const releaseSlot = () => {
    const next = waiters.shift();
    if (next) next();
    else activeRequests = Math.max(0, activeRequests - 1);
  };

  const waitForProviderStart = async (provider) => {
    const interval = providerIntervals[provider] || 0;
    if (!interval) return;
    const previous = providerTails.get(provider) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => { release = resolve; });
    providerTails.set(provider, current);
    await previous;
    try {
      const waitMs = Math.max(0, (providerNextStart.get(provider) || 0) - now());
      if (waitMs) await sleep(waitMs);
      providerNextStart.set(provider, now() + interval);
    } finally {
      release();
    }
  };

  const performRequest = async (url, options, provider) => {
    let lastError;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        await acquireSlot();
        try {
          await waitForProviderStart(provider);
          return await get(url, { ...options, timeout: timeoutMs });
        } finally {
          releaseSlot();
        }
      } catch (error) {
        lastError = error;
        if (attempt === maxAttempts - 1 || !isRetryableProviderError(error, provider)) break;

        const retryAfterMs = getRetryAfterMs(error.response?.headers);
        if (retryAfterMs !== null) {
          // Do not violate a long provider Retry-After by retrying early; fail over to cached data instead.
          if (retryAfterMs > MAX_RETRY_AFTER_MS) break;
          await sleep(retryAfterMs);
          continue;
        }

        const exponentialDelay = Math.min(250 * (2 ** attempt), MAX_BACKOFF_MS);
        const jitter = Math.floor(random() * Math.min(250, exponentialDelay * 0.5));
        await sleep(exponentialDelay + jitter);
      }
    }
    throw lastError;
  };

  const requestProvider = (url, options = {}, provider = 'Apple Music') => {
    const key = JSON.stringify([url, stableParams(options.params)]);
    if (inFlight.has(key)) return inFlight.get(key);

    const request = performRequest(url, options, provider);
    inFlight.set(key, request);
    request.finally(() => {
      if (inFlight.get(key) === request) inFlight.delete(key);
    }).catch(() => {});
    return request;
  };

  return {
    requestProvider,
    getActiveRequestCount: () => activeRequests,
    getInFlightCount: () => inFlight.size,
  };
};

const defaultRequester = createProviderRequester();

module.exports = {
  createProviderRequester,
  getRetryAfterMs,
  isRetryableProviderError,
  requestProvider: defaultRequester.requestProvider,
};
