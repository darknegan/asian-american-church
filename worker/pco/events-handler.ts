import type { Env } from '../env';
import { cacheKeyForCanonicalUrl, readCachedJson, storeCachedJson } from './cache';
import { assertAllowlistedKeys, normalizeEventInstancesDocument } from './normalize';
import { jsonResponse } from './json-response';
import {
  canonicalCacheUrl,
  parseEventsQuery,
  resolvePcoRange,
  validateEventsQuery,
} from './query';
import {
  fetchEventInstancesFromPco,
  PcoConfigError,
  PcoRateLimitError,
  PcoUpstreamError,
  useMockPco,
} from './pco-client';
import type { NormalizedEventsPayload } from './types';

export async function handleEventsRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, { status: 405 });
  }

  const rawQuery = parseEventsQuery(new URL(request.url));
  const validated = validateEventsQuery(rawQuery);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, { status: 400 });
  }
  const query = validated.query;

  const useCache = !useMockPco(env);
  const cache = (caches as CacheStorage & { readonly default: Cache }).default;
  const cacheKey = cacheKeyForCanonicalUrl(canonicalCacheUrl(request.url, query));

  if (useCache) {
    const cached = await readCachedJson(cache, cacheKey);
    if (cached) {
      return cached;
    }
  }

  try {
    const range = resolvePcoRange(query);
    const doc = await fetchEventInstancesFromPco(env, range);
    const payload: NormalizedEventsPayload = normalizeEventInstancesDocument(doc, query);
    assertAllowlistedKeys(payload);

    const fresh = jsonResponse(payload, { status: 200 });
    if (!useCache) {
      return fresh;
    }
    return storeCachedJson(cache, cacheKey, fresh, ctx);
  } catch (err) {
    if (err instanceof PcoRateLimitError) {
      const headers: HeadersInit = {};
      if (err.retryAfter) {
        headers['Retry-After'] = err.retryAfter;
      }
      return jsonResponse(
        { error: 'Rate limited by Planning Center. Please try again shortly.' },
        { status: 429, headers },
      );
    }
    if (err instanceof PcoConfigError) {
      return jsonResponse(
        { error: 'Events are temporarily unavailable (server configuration).' },
        { status: 503 },
      );
    }
    if (err instanceof PcoUpstreamError) {
      return jsonResponse(
        { error: 'Unable to load events from Planning Center.' },
        { status: 502 },
      );
    }
    return jsonResponse({ error: 'Unexpected error loading events.' }, { status: 500 });
  }
}