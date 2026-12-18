import { describe, expect, it } from 'vitest';

import type { Env } from './env';
import worker from './index';

const env = { ASSETS: {} as Fetcher } as Env;
const ctx = {} as ExecutionContext;

describe('worker fetch', () => {
  it('returns JSON 404 for unknown /api/* routes', async () => {
    const response = await worker.fetch(new Request('https://gcc.test/api/foo'), env, ctx);
    expect(response.status).toBe(404);
    expect(response.headers.get('Content-Type')).toContain('application/json');
    const body = (await response.json()) as { error: string };
    expect(body.error).toBeTruthy();
  });
});