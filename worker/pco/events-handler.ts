import type { Env } from '../env';
import { cacheKeyForRequest, readCachedJson, storeCachedJson } from './cache';
import {
  normalizeEventInstancesDocument,
  parseEventsQuery,
  assertAllowlistedPayload,
} from './normalize';
import {
  fetchEventInstancesFromPco,
  PcoConfigError,
  PcoRateLimitError,
  PcoUpstreamError,
  useMockPco,
} from './pco-client';
import type { NormalizedEventsPayload } from './types';

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(body), { ...init, headers });
}

function resolvePcoRange(query: ReturnType<typeof parseEventsQuery>): {
  startsAtGte: string | null;
  startsAtLte: string | null;
} {
  if (query.month && /^\d{4}-\d{2}$/.test(query.month)) {
    const [y, m] = query.month.split('-').map(Number);
    return {
      startsAtGte: new Date(Date.UTC(y, m - 1, 1)).toISOString(),
      startsAtLte: new Date(Date.UTC(y, m, 0, 23, 59, 59, 999)).toISOString(),
    };
  }
  return { startsAtGte: query.startsAtGte, startsAtLte: query.startsAtLte };
}

export async function handleEventsRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, { status: 405 });
  }

  const query = parseEventsQuery(new URL(request.url));
  const useCache = !useMockPco(env);
  const cache = caches.default;
  const cacheKey = cacheKeyForRequest(request);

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
    assertAllowlistedPayload(payload);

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