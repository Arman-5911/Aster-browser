export type CacheStats = {
  size: number;
  capacity: number;
  hits: number;
  misses: number;
  evictions: number;
};

type CacheEntry<V> = {
  value: V;
  expiresAt?: number;
};

/**
 * Bounded in-memory LRU cache with optional per-entry TTL.
 * Keeps local browser memory usage deterministic without external services.
 */
export class LruCache<K, V> {
  private entries = new Map<K, CacheEntry<V>>();
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(
    private readonly capacity: number,
    private readonly defaultTtlMs?: number,
  ) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new Error('LruCache capacity must be a positive integer.');
    }
  }

  private isExpired(entry: CacheEntry<V>, now: number): boolean {
    return entry.expiresAt !== undefined && now >= entry.expiresAt;
  }

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (this.isExpired(entry, Date.now())) {
      this.entries.delete(key);
      this.misses += 1;
      return undefined;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  has(key: K): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    if (this.isExpired(entry, Date.now())) {
      this.entries.delete(key);
      return false;
    }
    return true;
  }

  set(key: K, value: V, ttlMs = this.defaultTtlMs): void {
    const now = Date.now();
    if (this.entries.has(key)) {
      this.entries.delete(key);
    } else if (this.entries.size >= this.capacity) {
      this.prune(now);
      if (this.entries.size >= this.capacity) {
        const oldest = this.entries.keys().next().value;
        if (oldest !== undefined) {
          this.entries.delete(oldest);
          this.evictions += 1;
        }
      }
    }
    this.entries.set(key, {
      value,
      expiresAt: ttlMs !== undefined && ttlMs > 0 ? now + ttlMs : undefined,
    });
  }

  delete(key: K): boolean {
    return this.entries.delete(key);
  }

  clear(): void {
    this.entries.clear();
  }

  prune(now = Date.now()): number {
    let removed = 0;
    for (const [key, entry] of this.entries) {
      if (this.isExpired(entry, now)) {
        this.entries.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  get size(): number {
    this.prune();
    return this.entries.size;
  }

  stats(): CacheStats {
    this.prune();
    return {
      size: this.entries.size,
      capacity: this.capacity,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
    };
  }
}
