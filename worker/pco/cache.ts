const CACHE_TTL_SECONDS = 300;
const STALE_WHILE_REVALIDATE_SECONDS = 600;

export function cacheKeyForRequest(request: Request): Request {
  const url = new URL(request.url);
  url.searchParams.sort();
  return new Request(url.toString(), { method: 'GET' });
}

export async function readCachedJson(
  cache: Cache,
  key: Request,
): Promise<Response | null> {
  const cached = await cache.match(key);
  if (!cached) return null;
  return cached;
}

export function withCacheHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set(
    'Cache-Control',
    `public, max-age=${CACHE_TTL_SECONDS}, stale-while-revalidate=${STALE_WHILE_REVALIDATE_SECONDS}`,
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function storeCachedJson(
  cache: Cache,
  key: Request,
  response: Response,
  ctx: ExecutionContext,
): Promise<Response> {
  const toStore = withCacheHeaders(response.clone());
  ctx.waitUntil(cache.put(key, toStore.clone()));
  return toStore;
}