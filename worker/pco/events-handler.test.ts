import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Env } from '../env';
import { handleEventsRequest } from './events-handler';
import {
  PcoConfigError,
  PcoRateLimitError,
  PcoUpstreamError,
  fetchEventInstancesFromPco,
} from './pco-client';
import fixtureDoc from './fixtures/event-instances.json';
import type { PcoJsonApiDocument } from './types';

vi.mock('./pco-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./pco-client')>();
  return {
    ...actual,
    fetchEventInstancesFromPco: vi.fn(),
  };
});

const mockFetch = vi.mocked(fetchEventInstancesFromPco);

function mockEnv(overrides: Partial<Env> = {}): Env {
  return {
    ASSETS: {} as Fetcher,
    PCO_USE_MOCK: 'true',
    ...overrides,
  };
}

const memoryCache = new Map<string, Response>();

const publicCopyFixture: PcoJsonApiDocument = {
  data: [
    {
      type: 'EventInstance',
      id: 'pcopy',
      attributes: {
        starts_at: '2026-12-20T16:00:00Z',
        ends_at: '2026-12-20T18:00:00Z',
        description:
          'Bring your microphone; email the owner if you need a phone reminder.',
        location: 'Phone booth',
        image_url: null,
        kind: 'Event',
      },
      relationships: {
        event: { data: { type: 'Event', id: 'e1' } },
        tags: { data: [] },
      },
    },
  ],
  included: [
    {
      type: 'Event',
      id: 'e1',
      attributes: {
        title: 'Owner email phone night',
        summary: 'Outreach',
        visible_in_church_center: true,
        link_only: false,
        featured: false,
        registration_url: null,
        church_center_url: 'https://example.com',
      },
    },
  ],
};

describe('handleEventsRequest', () => {
  beforeEach(() => {
    vi.stubGlobal('caches', {
      default: {
        match: async (key: Request) => memoryCache.get(key.url) ?? null,
        put: async (key: Request, value: Response) => {
          memoryCache.set(key.url, value.clone());
        },
      },
    });
    memoryCache.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('returns normalized JSON for events', async () => {
    mockFetch.mockResolvedValue(fixtureDoc);
    const request = new Request('https://gcc.test/api/pco/events?month=2026-12');
    const ctx = { waitUntil: vi.fn() } as unknown as ExecutionContext;
    const response = await handleEventsRequest(request, mockEnv(), ctx);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { events: { id: string }[] };
    expect(body.events.length).toBeGreaterThan(0);
  });

  it('returns 200 when public text mentions email, phone, microphone, and owner', async () => {
    mockFetch.mockResolvedValue(publicCopyFixture);
    const request = new Request('https://gcc.test/api/pco/events?month=2026-12');
    const ctx = { waitUntil: vi.fn() } as unknown as ExecutionContext;
    const response = await handleEventsRequest(request, mockEnv(), ctx);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { events: { description: string }[] };
    expect(body.events[0]?.description).toMatch(/microphone/i);
  });

  it('returns 400 for invalid month', async () => {
    const request = new Request('https://gcc.test/api/pco/events?month=2026-13');
    const response = await handleEventsRequest(request, mockEnv(), {} as ExecutionContext);
    expect(response.status).toBe(400);
  });

  it('uses the same cache entry when extra query params are present', async () => {
    mockFetch.mockResolvedValue(fixtureDoc);
    const ctx = { waitUntil: vi.fn() } as unknown as ExecutionContext;
    await handleEventsRequest(
      new Request('https://gcc.test/api/pco/events?month=2026-12'),
      mockEnv({ PCO_USE_MOCK: undefined, PCO_APP_ID: 'x', PCO_SECRET: 'y' }),
      ctx,
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
    mockFetch.mockClear();
    await handleEventsRequest(
      new Request('https://gcc.test/api/pco/events?month=2026-12&cb=123'),
      mockEnv({ PCO_USE_MOCK: undefined, PCO_APP_ID: 'x', PCO_SECRET: 'y' }),
      ctx,
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('returns 429 with Retry-After when PCO rate limits', async () => {
    mockFetch.mockRejectedValue(new PcoRateLimitError('120'));
    const request = new Request('https://gcc.test/api/pco/events?month=2026-12');
    const response = await handleEventsRequest(
      request,
      mockEnv({ PCO_USE_MOCK: undefined }),
      {} as ExecutionContext,
    );
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('120');
  });

  it('returns 503 when credentials missing', async () => {
    mockFetch.mockRejectedValue(new PcoConfigError('missing'));
    const request = new Request('https://gcc.test/api/pco/events?month=2026-12');
    const response = await handleEventsRequest(
      request,
      mockEnv({ PCO_USE_MOCK: undefined }),
      {} as ExecutionContext,
    );
    expect(response.status).toBe(503);
  });

  it('returns 502 on upstream errors', async () => {
    mockFetch.mockRejectedValue(new PcoUpstreamError(500, 'fail'));
    const request = new Request('https://gcc.test/api/pco/events?month=2026-12');
    const response = await handleEventsRequest(
      request,
      mockEnv({ PCO_USE_MOCK: undefined }),
      {} as ExecutionContext,
    );
    expect(response.status).toBe(502);
  });
});