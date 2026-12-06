// Redis-compatible store. Uses ioredis when REDIS_URL is set, else an in-memory fallback.
// Only the commands below are used, so the same code maps 1:1 to Devvit's Redis API.
import Redis from 'ioredis';

class MemoryStore {
  constructor() { this.d = new Map(); }
  async get(k) { return this.d.has(k) ? String(this.d.get(k)) : null; }
  async set(k, v) { this.d.set(k, String(v)); return 'OK'; }
  async incr(k) { const n = Number(this.d.get(k) || 0) + 1; this.d.set(k, n); return n; }
  async hsetnx(k, f, v) {
    const h = this.d.get(k) || new Map(); this.d.set(k, h);
    if (h.has(f)) return 0; h.set(f, String(v)); return 1;
  }
  async hset(k, f, v) { const h = this.d.get(k) || new Map(); this.d.set(k, h); h.set(f, String(v)); return 1; }
  async hget(k, f) { const h = this.d.get(k); return h && h.has(f) ? h.get(f) : null; }
  async hincrby(k, f, n) {
    const h = this.d.get(k) || new Map(); this.d.set(k, h);
    const v = Number(h.get(f) || 0) + n; h.set(f, String(v)); return v;
  }
  async hgetall(k) { const h = this.d.get(k); return h ? Object.fromEntries(h) : {}; }
  async lpush(k, v) { const l = this.d.get(k) || []; this.d.set(k, l); l.unshift(v); return l.length; }
  async lrange(k, a, b) { const l = this.d.get(k) || []; return l.slice(a, b === -1 ? undefined : b + 1); }
}

export function createStore() {
  if (process.env.REDIS_URL) {
    const r = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 3 });
    r.on('error', (e) => console.error('[redis]', e.message));
    console.log('[store] using Redis');
    return r;
  }
  console.log('[store] using in-memory store (set REDIS_URL for persistence)');
  return new MemoryStore();
}
