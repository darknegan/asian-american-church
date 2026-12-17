import { describe, expect, it } from 'vitest';

import fixtureDoc from './fixtures/event-instances.json';
import { isInstantInChicagoMonth } from './chicago-calendar';
import {
  assertAllowlistedKeys,
  assertFixturePayloadHasNoRawPii,
  filterByQueryRange,
  normalizeEventInstancesDocument,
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

  it('strips raw PCO PII from fixtures (test-only assertion)', () => {
    const payload = normalizeEventInstancesDocument(doc, {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    assertFixturePayloadHasNoRawPii(payload);
  });

  it('allows public copy mentioning email, phone, microphone, and owner at runtime', () => {
    const publicCopyDoc: PcoJsonApiDocument = {
      data: [
        {
          type: 'EventInstance',
          id: 'public-copy',
          attributes: {
            starts_at: '2026-12-20T16:00:00Z',
            ends_at: '2026-12-20T18:00:00Z',
            description:
              'Bring your microphone; email the owner if you need a phone reminder.',
            location: 'Main phone desk',
            image_url: null,
            kind: 'Event',
          },
          relationships: {
            event: { data: { type: 'Event', id: 'ev-public' } },
            tags: { data: [] },
          },
        },
      ],
      included: [
        {
          type: 'Event',
          id: 'ev-public',
          attributes: {
            title: 'Owner outreach — email & phone signup',
            summary: 'Outreach',
            visible_in_church_center: true,
            link_only: false,
            featured: false,
            registration_url: null,
            church_center_url: 'https://example.com/event',
          },
        },
      ],
    };
    const payload = normalizeEventInstancesDocument(publicCopyDoc, {
      month: '2026-12',
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(() => assertAllowlistedKeys(payload)).not.toThrow();
    expect(payload.events[0]?.description).toMatch(/microphone/i);
  });

  it('filters by Chicago month query', () => {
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
      expect(isInstantInChicagoMonth(ev.startsAt, 2026, 12)).toBe(true);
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