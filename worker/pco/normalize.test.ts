import { describe, expect, it } from 'vitest';

import fixtureDoc from './fixtures/event-instances.json';
import {
  assertAllowlistedPayload,
  filterByQueryRange,
  normalizeEventInstancesDocument,
  parseEventsQuery,
} from './normalize';
import type { NormalizedPcoEvent, PcoJsonApiDocument } from './types';

describe('normalizeEventInstancesDocument', () => {
  const doc = fixtureDoc as PcoJsonApiDocument;

  it('keeps only public Church Center events', () => {
    const payload = normalizeEventInstancesDocument(doc, {
      month: '2026-12',
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events.map((e) => e.id)).toEqual(['1001', '1005', '1002', '1003', '1004']);
    expect(payload.events.some((e) => e.title.includes('Staff-only'))).toBe(false);
  });

  it('strips PII and enforces allowlist', () => {
    const payload = normalizeEventInstancesDocument(doc, {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    assertAllowlistedPayload(payload);
    const blob = JSON.stringify(payload);
    expect(blob).not.toMatch(/owner-secret|private@example.com|555-0100|owner_notes/i);
  });

  it('filters by month query', () => {
    const all = normalizeEventInstancesDocument(doc, {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    const decOnly = normalizeEventInstancesDocument(doc, {
      month: '2026-12',
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(decOnly.events.length).toBeLessThanOrEqual(all.events.length);
    for (const ev of decOnly.events) {
      expect(ev.startsAt.startsWith('2026-12')).toBe(true);
    }
  });

  it('maps featured and registration URLs from Event', () => {
    const payload = normalizeEventInstancesDocument(doc, {
      month: '2026-12',
      startsAtGte: null,
      startsAtLte: null,
    });
    const featured = payload.events.find((e) => e.featured);
    expect(featured?.title).toBe('Neighborhood clean-up & grill');
    expect(featured?.registrationUrl).toContain('churchcenter.com');
  });
});

describe('filterByQueryRange', () => {
  const sample: NormalizedPcoEvent[] = [
    {
      id: '1',
      eventId: '1',
      title: 'A',
      summary: null,
      description: null,
      location: null,
      imageUrl: null,
      kind: null,
      startsAt: '2026-03-10T12:00:00Z',
      endsAt: '2026-03-10T13:00:00Z',
      featured: false,
      registrationUrl: null,
      churchCenterUrl: null,
      tagNames: [],
    },
    {
      id: '2',
      eventId: '2',
      title: 'B',
      summary: null,
      description: null,
      location: null,
      imageUrl: null,
      kind: null,
      startsAt: '2026-04-02T12:00:00Z',
      endsAt: '2026-04-02T13:00:00Z',
      featured: false,
      registrationUrl: null,
      churchCenterUrl: null,
      tagNames: [],
    },
  ];

  it('respects explicit gte/lte', () => {
    const result = filterByQueryRange(sample, {
      month: null,
      startsAtGte: '2026-03-01T00:00:00Z',
      startsAtLte: '2026-03-31T23:59:59Z',
    });
    expect(result.map((e) => e.id)).toEqual(['1']);
  });
});

describe('parseEventsQuery', () => {
  it('reads month and bracket-style params', () => {
    const url = new URL('https://example.com/api/pco/events?month=2026-03&where[starts_at][gte]=a');
    expect(parseEventsQuery(url).month).toBe('2026-03');
    expect(parseEventsQuery(url).startsAtGte).toBe('a');
  });
});