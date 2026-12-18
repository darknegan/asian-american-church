import { describe, expect, it } from 'vitest';

import { canonicalCacheUrl, parseEventsQuery, validateEventsQuery } from './query';

describe('validateEventsQuery', () => {
  it('accepts valid month keys', () => {
    const result = validateEventsQuery({ month: '2026-12', startsAtGte: null, startsAtLte: null });
    expect(result.ok).toBe(true);
  });

  it('rejects invalid month', () => {
    const result = validateEventsQuery({ month: '2026-13', startsAtGte: null, startsAtLte: null });
    expect(result.ok).toBe(false);
  });

  it('rejects mixing month and range', () => {
    const result = validateEventsQuery({
      month: '2026-12',
      startsAtGte: '2026-12-01T00:00:00Z',
      startsAtLte: null,
    });
    expect(result.ok).toBe(false);
  });

  it('rejects invalid ISO datetimes', () => {
    const result = validateEventsQuery({
      month: null,
      startsAtGte: 'not-a-date',
      startsAtLte: null,
    });
    expect(result.ok).toBe(false);
  });
});

describe('canonicalCacheUrl', () => {
  it('ignores arbitrary cache-busting query params', () => {
    const query = { month: '2026-12', startsAtGte: null, startsAtLte: null };
    const a = canonicalCacheUrl('https://gcc.test/api/pco/events?month=2026-12&cb=1', query);
    const b = canonicalCacheUrl('https://gcc.test/api/pco/events?month=2026-12', query);
    expect(a).toBe(b);
  });
});

describe('parseEventsQuery', () => {
  it('reads bracket-style PCO params', () => {
    const url = new URL('https://example.com/api/pco/events?where[starts_at][gte]=2026-01-01T00:00:00Z');
    expect(parseEventsQuery(url).startsAtGte).toBe('2026-01-01T00:00:00Z');
  });
});