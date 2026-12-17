import type { Env } from './env';
import { jsonResponse } from './pco/json-response';
import { handlePcoApi } from './pco/router';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (url.pathname.startsWith('/api/pco/')) {
        return handlePcoApi(request, env, ctx);
      }
      return jsonResponse({ error: 'Not found' }, { status: 404 });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;