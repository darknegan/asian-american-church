import type { Env } from '../env';
import { handleEventsRequest } from './events-handler';

export async function handlePcoApi(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  const segments = pathname.split('/').filter(Boolean);
  // /api/pco/:type
  const type = segments[2];

  switch (type) {
    case 'events':
      return handleEventsRequest(request, env, ctx);
    default:
      return jsonError('Not found', 404);
  }
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}