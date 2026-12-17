import type { Env } from '../env';
import { handleEventsRequest } from './events-handler';
import { jsonResponse } from './json-response';

export async function handlePcoApi(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length !== 3 || segments[0] !== 'api' || segments[1] !== 'pco') {
    return jsonResponse({ error: 'Not found' }, { status: 404 });
  }

  const type = segments[2];

  switch (type) {
    case 'events':
      return handleEventsRequest(request, env, ctx);
    default:
      return jsonResponse({ error: 'Not found' }, { status: 404 });
  }
}