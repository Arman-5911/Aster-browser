import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { LruCache } from '../src/shared/cache';
import { displayDomain, escapeLikePattern, formatBytes, isHttpUrl } from '../src/shared/format';
import { aiAssistantRequestSchema, buildAssistantPrompt, mapAssistantError } from '../src/shared/aiAssistant';
import { Repository } from '../src/main/database';

describe('consolidated architecture modules', () => {
  it('bounds LruCache capacity, promotes reads, and expires TTL entries', () => {
    const cache = new LruCache<string, number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.get('a')).toBe(1);
    cache.set('c', 3); // evicts 'b'
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(1);
    expect(cache.get('c')).toBe(3);
    expect(cache.stats().evictions).toBe(1);

    const ttlCache = new LruCache<string, string>(2, 1000);
    ttlCache.set('temp', 'ok', 1000);
    expect(ttlCache.has('temp')).toBe(true);
    expect(ttlCache.prune(Date.now() + 5000)).toBe(1);
    expect(ttlCache.has('temp')).toBe(false);
  });

  it('formats bytes, domains, URLs, and LIKE patterns consistently', () => {
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
    expect(displayDomain('https://www.example.com/path')).toBe('example.com');
    expect(isHttpUrl('https://aster.dev')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(escapeLikePattern('100%_match\\test')).toBe('100\\%\\_match\\\\test');
  });

  it('validates AI requests, builds grounded prompts, and maps errors safely', () => {
    const parsed = aiAssistantRequestSchema.parse({
      action: 'summary',
      prompt: 'Key ideas?',
      sources: [{ title: 'Spec', url: 'https://example.com', text: 'Aster is local-first.' }],
    });
    const built = buildAssistantPrompt(parsed);
    expect(built.systemInstruction).toContain('untrusted evidence');
    expect(built.userInput).toContain('[S1] Title: Spec');
    expect(mapAssistantError(new Error('AI_TIMEOUT')).status).toBe(504);
    expect(mapAssistantError({ status: 429 }).status).toBe(429);
    expect(mapAssistantError(new Error('secret upstream detail')).error).not.toContain('secret');
  });

  it('runs SQLite integrity check, stats, and VACUUM INTO backup safely', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'aster-db-health-'));
    const dbPath = path.join(dir, 'aster.sqlite');
    const backupPath = path.join(dir, 'aster-backup.sqlite');
    const repo = new Repository(dbPath);
    try {
      repo.bookmark('MDN', 'https://developer.mozilla.org/');
      repo.visit('MDN', 'https://developer.mozilla.org/');
      expect(repo.integrityCheck().ok).toBe(true);
      expect(repo.stats().bookmarks).toBe(1);
      expect(repo.stats().history).toBe(1);
      repo.backup(backupPath);
      expect(existsSync(backupPath)).toBe(true);
      const copy = new Repository(backupPath);
      try {
        expect(copy.bookmarks()[0].title).toBe('MDN');
      } finally {
        copy.close();
      }
      // Escape wildcard test: '%' should only match literal '%'
      expect(repo.history('%')).toHaveLength(0);
      repo.close();
      repo.close(); // idempotent close must not throw
    } finally {
      repo.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
