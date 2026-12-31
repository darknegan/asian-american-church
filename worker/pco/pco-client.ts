import type { Env } from '../env';
import type { PcoJsonApiDocument } from './types';
import fixtureDoc from './fixtures/event-instances.json';

export const PCO_API_VERSION = '2026-10-19';
const PCO_BASE = 'https://api.planningcenteronline.com/calendar/v2';

export function useMockPco(env: Env): boolean {
  return env.PCO_USE_MOCK === 'true' || env.PCO_USE_MOCK === '1';
}

export function hasPcoCredentials(env: Env): boolean {
  return Boolean(env.PCO_APP_ID && env.PCO_SECRET);
}

export interface FetchEventInstancesParams {
  readonly startsAtGte: string | null;
  readonly startsAtLte: string | null;
}

export function buildPcoUrl(params: FetchEventInstancesParams): string {
  const url = new URL(`${PCO_BASE}/event_instances`);
  url.searchParams.set('filter', 'future,not_canceled,event_request_approved');
  url.searchParams.set('order', 'starts_at');
  url.searchParams.set('per_page', '100');
  url.searchParams.set('include', 'event,event.calendar,event.tags,event_times,tags');
  url.searchParams.set(
    'fields[EventInstance]',
    'starts_at,ends_at,location,name,church_center_url,event,tags',
  );

  if (params.startsAtGte) {
    url.searchParams.set('where[starts_at][gte]', params.startsAtGte);
  }
  if (params.startsAtLte) {
    url.searchParams.set('where[starts_at][lte]', params.startsAtLte);
  }

  return url.toString();
}

export async function fetchEventInstancesFromPco(
  env: Env,
  params: FetchEventInstancesParams,
): Promise<PcoJsonApiDocument> {
  if (useMockPco(env)) {
    return fixtureDoc as PcoJsonApiDocument;
  }

  if (!hasPcoCredentials(env)) {
    throw new PcoConfigError('Planning Center credentials are not configured');
  }

  const auth = btoa(`${env.PCO_APP_ID}:${env.PCO_SECRET}`);
  const response = await fetch(buildPcoUrl(params), {
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: 'application/json',
      'X-PCO-API-Version': PCO_API_VERSION,
    },
  });

  if (response.status === 429) {
    const retryAfter = response.headers.get('Retry-After');
    throw new PcoRateLimitError(retryAfter);
  }

  if (!response.ok) {
    const body = await response.text();
    throw new PcoUpstreamError(response.status, body.slice(0, 500));
  }

  return (await response.json()) as PcoJsonApiDocument;
}

export class PcoConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PcoConfigError';
  }
}

export class PcoRateLimitError extends Error {
  readonly retryAfter: string | null;

  constructor(retryAfter: string | null) {
    super('Planning Center rate limit exceeded');
    this.name = 'PcoRateLimitError';
    this.retryAfter = retryAfter;
  }
}

export class PcoUpstreamError extends Error {
  readonly status: number;
  readonly bodySnippet: string;

  constructor(status: number, bodySnippet: string) {
    super(`Planning Center upstream error (${status})`);
    this.name = 'PcoUpstreamError';
    this.status = status;
    this.bodySnippet = bodySnippet;
  }
}
