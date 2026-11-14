const clone = (value) => JSON.parse(JSON.stringify(value));

class ProviderResponseCache {
  constructor({ maxEntries = 250, now = Date.now } = {}) {
    this.maxEntries = maxEntries;
    this.now = now;
    this.entries = new Map();
    this.inFlight = new Map();
  }

  set(key, value, { ttlMs, staleIfErrorMs = 0 }) {
    const cachedAt = this.now();
    const entry = {
      value: clone(value),
      cachedAt,
      freshUntil: cachedAt + ttlMs,
      staleUntil: cachedAt + ttlMs + staleIfErrorMs,
    };
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.evictOverflow();
    return { cachedAt };
  }

  getFresh(key) {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.freshUntil <= this.now()) return null;
    this.touch(key, entry);
    return { value: clone(entry.value), cachedAt: entry.cachedAt };
  }

  getStale(key) {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.staleUntil <= this.now()) {
      this.entries.delete(key);
      return null;
    }
    this.touch(key, entry);
    return { value: clone(entry.value), cachedAt: entry.cachedAt };
  }

  async getOrLoad(key, { ttlMs, staleIfErrorMs = 0, forceRefresh = false, load, isTransient = () => false }) {
    if (!forceRefresh) {
      const fresh = this.getFresh(key);
      if (fresh) return { ...fresh, source: 'cache' };
    }

    let pending = this.inFlight.get(key);
    if (!pending) {
      pending = (async () => {
        try {
          const value = await load();
          const { cachedAt } = this.set(key, value, { ttlMs, staleIfErrorMs });
          return { value, cachedAt, source: 'provider' };
        } catch (error) {
          if (isTransient(error)) {
            const stale = this.getStale(key);
            if (stale) return { ...stale, source: 'stale-cache' };
          }
          throw error;
        }
      })();
      this.inFlight.set(key, pending);
      pending.finally(() => {
        if (this.inFlight.get(key) === pending) this.inFlight.delete(key);
      }).catch(() => {});
    }

    const result = await pending;
    return { ...result, value: clone(result.value) };
  }

  clear() {
    this.entries.clear();
  }

  touch(key, entry) {
    this.entries.delete(key);
    this.entries.set(key, entry);
  }

  evictOverflow() {
    while (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value);
    }
  }
}

module.exports = ProviderResponseCache;
