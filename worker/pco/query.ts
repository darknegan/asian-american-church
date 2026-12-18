import {
  chicagoMonthRangeIso,
  isValidIsoDateTime,
  isValidMonthKey,
  parseMonthKey,
} from './chicago-calendar';
import type { EventsQuery } from './types';

export type EventsQueryParseResult =
  | { readonly ok: true; readonly query: EventsQuery }
  | { readonly ok: false; readonly error: string };

export function parseEventsQuery(url: URL): EventsQuery {
  const month = url.searchParams.get('month');
  return {
    month,
    startsAtGte:
      url.searchParams.get('starts_at_gte') ?? url.searchParams.get('where[starts_at][gte]'),
    startsAtLte:
      url.searchParams.get('starts_at_lte') ?? url.searchParams.get('where[starts_at][lte]'),
  };
}

export function validateEventsQuery(raw: EventsQuery): EventsQueryParseResult {
  const hasMonth = Boolean(raw.month);
  const hasRange = Boolean(raw.startsAtGte || raw.startsAtLte);

  if (hasMonth && hasRange) {
    return { ok: false, error: 'Use either month or starts_at_gte/lte, not both.' };
  }

  if (raw.month) {
    if (!isValidMonthKey(raw.month)) {
      return { ok: false, error: 'Invalid month; use YYYY-MM with month 01–12.' };
    }
    return { ok: true, query: { month: raw.month, startsAtGte: null, startsAtLte: null } };
  }

  if (raw.startsAtGte && !isValidIsoDateTime(raw.startsAtGte)) {
    return { ok: false, error: 'Invalid starts_at_gte; use an ISO-8601 datetime.' };
  }
  if (raw.startsAtLte && !isValidIsoDateTime(raw.startsAtLte)) {
    return { ok: false, error: 'Invalid starts_at_lte; use an ISO-8601 datetime.' };
  }

  return {
    ok: true,
    query: {
      month: null,
      startsAtGte: raw.startsAtGte,
      startsAtLte: raw.startsAtLte,
    },
  };
}

export function resolvePcoRange(query: EventsQuery): {
  startsAtGte: string | null;
  startsAtLte: string | null;
} {
  if (query.month && isValidMonthKey(query.month)) {
    const parsed = parseMonthKey(query.month);
    if (parsed) {
      return chicagoMonthRangeIso(parsed.year, parsed.month);
    }
  }
  return { startsAtGte: query.startsAtGte, startsAtLte: query.startsAtLte };
}

export function canonicalCacheUrl(requestUrl: string, query: EventsQuery): string {
  const base = new URL(requestUrl);
  const url = new URL('/api/pco/events', base.origin);
  if (query.month) {
    url.searchParams.set('month', query.month);
  } else {
    if (query.startsAtGte) url.searchParams.set('starts_at_gte', query.startsAtGte);
    if (query.startsAtLte) url.searchParams.set('starts_at_lte', query.startsAtLte);
  }
  return url.toString();
}