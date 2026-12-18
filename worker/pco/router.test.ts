import { describe, expect, it, vi } from 'vitest';

import type { Env } from '../env';
import { handlePcoApi } from './router';

vi.mock('./events-handler', () => ({
  handleEventsRequest: vi.fn(async () => new Response('{"events":[]}', { status: 200 })),
}));

describe('handlePcoApi', () => {
  const env = { ASSETS: {} as Fetcher } as Env;

  it('routes /api/pco/events', async () => {
    const response = await handlePcoApi(
      new Request('https://gcc.test/api/pco/events'),
      env,
      {} as ExecutionContext,
    );
    expect(response.status).toBe(200);
  });

  it('returns 404 JSON for unknown types', async () => {
    const response = await handlePcoApi(
      new Request('https://gcc.test/api/pco/unknown'),
      env,
      {} as ExecutionContext,
    );
    expect(response.status).toBe(404);
    expect(response.headers.get('Content-Type')).toContain('application/json');
  });

  it('returns 404 JSON for extra path segments', async () => {
    const response = await handlePcoApi(
      new Request('https://gcc.test/api/pco/events/extra'),
      env,
      {} as ExecutionContext,
    );
    expect(response.status).toBe(404);
  });

  it('returns 404 JSON for /api/pco without type', async () => {
    const response = await handlePcoApi(
      new Request('https://gcc.test/api/pco'),
      env,
      {} as ExecutionContext,
    );
    expect(response.status).toBe(404);
  });
});