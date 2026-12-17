import { describe, expect, it, vi } from 'vitest';

import { cacheKeyForRequest, storeCachedJson, withCacheHeaders } from './cache';

describe('cache helpers', () => {
  it('sorts query params for stable cache keys', () => {
    const a = cacheKeyForRequest(new Request('https://x.test/api/pco/events?month=2026-03&foo=1'));
    const b = cacheKeyForRequest(new Request('https://x.test/api/pco/events?foo=1&month=2026-03'));
    expect(a.url).toBe(b.url);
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

    await storeCachedJson(cache, key, response, { waitUntil } as ExecutionContext);
    expect(waitUntil).toHaveBeenCalled();
    expect(put).toHaveBeenCalled();
  });
});