import { describe, expect, it, vi } from 'vitest';

import { cacheKeyForCanonicalUrl, storeCachedJson, withCacheHeaders } from './cache';

describe('cache helpers', () => {
  it('uses canonical URL as cache key', () => {
    const key = cacheKeyForCanonicalUrl('https://x.test/api/pco/events?month=2026-03');
    expect(key.url).toBe('https://x.test/api/pco/events?month=2026-03');
  });

  it('adds cache-control with SWR', () => {
    const res = withCacheHeaders(new Response('{}', { status: 200 }));
    expect(res.headers.get('Cache-Control')).toMatch(/max-age=300/);
    expect(res.headers.get('Cache-Control')).toMatch(/stale-while-revalidate=600/);
  });

  it('stores response in cache via waitUntil', async () => {
    const put = vi.fn(async () => undefined);
    const cache = { match: vi.fn(), put } as unknown as Cache;
    const waitUntil = vi.fn();
    const key = new Request('https://x.test/api/pco/events');
    const response = new Response('{"events":[]}', {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

    const ctx = { waitUntil } as unknown as ExecutionContext;
    await storeCachedJson(cache, key, response, ctx);
    expect(waitUntil).toHaveBeenCalled();
    expect(put).toHaveBeenCalled();
  });
});