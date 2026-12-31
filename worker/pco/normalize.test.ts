import { describe, expect, it } from 'vitest';

import fixtureDoc from './fixtures/event-instances.json';
import sparseNoRelationshipsFixture from './fixtures/event-instances-sparse-no-relationships.json';
import withEventTagsFixture from './fixtures/event-instances-with-event-tags.json';
import documentedAttributesFixture from './fixtures/event-instances-documented-attributes.json';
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

  it('does not throw when description contains an out-of-range numeric entity', () => {
    const invalidEntityDoc: PcoJsonApiDocument = {
      data: [
        {
          type: 'EventInstance',
          id: 'invalid-entity',
          attributes: {
            starts_at: '2026-12-20T16:00:00Z',
            ends_at: '2026-12-20T18:00:00Z',
            description: '<p>Bad char &#x110000; here</p>',
            location: 'Sanctuary',
            image_url: null,
            kind: 'Event',
          },
          relationships: {
            event: { data: { type: 'Event', id: 'ev-invalid-entity' } },
            tags: { data: [] },
          },
        },
      ],
      included: [
        {
          type: 'Event',
          id: 'ev-invalid-entity',
          attributes: {
            title: 'Service with invalid entity',
            summary: 'Test',
            visible_in_church_center: true,
            link_only: false,
            featured: false,
            registration_url: null,
            church_center_url: 'https://example.com/event',
          },
        },
      ],
    };
    expect(() =>
      normalizeEventInstancesDocument(invalidEntityDoc, {
        month: '2026-12',
        startsAtGte: null,
        startsAtLte: null,
      }),
    ).not.toThrow();
    const payload = normalizeEventInstancesDocument(invalidEntityDoc, {
      month: '2026-12',
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events[0]?.description).toContain('\uFFFD');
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

  it('maps category from parent Event calendar (ID-first) and keeps allowlist', () => {
    const payload = normalizeEventInstancesDocument(doc, {
      month: '2026-12',
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events.find((e) => e.id === '1001')?.category).toBe('Equip Courses');
    expect(payload.events.find((e) => e.id === '1002')?.category).toBe('Gospel Community Church');
    expect(payload.events.find((e) => e.id === '1003')?.category).toBe('Gospel Community Church');
    expect(payload.events.find((e) => e.id === '1004')?.category).toBe(
      'FBC Rogers Collaboration',
    );
    expect(payload.events.find((e) => e.id === '1005')?.category).toBe("Men's Ministry");
    expect(() => assertAllowlistedKeys(payload)).not.toThrow();
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toMatch(/"115060"|"223431"|"196795"|owner_name|fixture-only/);
    expect(serialized).not.toMatch(/fixture owner/);
  });
});

describe('normalizeEventInstancesDocument — calendar category edge cases', () => {
  function minimalDoc(
    calendarId: string | undefined,
    calendarName: string | null,
    eventCalendarIdOverride?: string,
  ): PcoJsonApiDocument {
    const calId = eventCalendarIdOverride ?? calendarId ?? 'cal-x';
    return {
      data: [
        {
          type: 'EventInstance',
          id: 'edge-inst',
          attributes: {
            starts_at: '2026-12-20T16:00:00Z',
            ends_at: '2026-12-20T17:00:00Z',
            location: 'Hall',
          },
          relationships: {
            event: { data: { type: 'Event', id: 'edge-ev' } },
            tags: { data: [] },
          },
        },
      ],
      included: [
        {
          type: 'Event',
          id: 'edge-ev',
          attributes: {
            title: 'Edge case event',
            visible_in_church_center: true,
            link_only: false,
            featured: false,
          },
          relationships: calendarId
            ? { calendar: { data: { type: 'Calendar', id: calId } } }
            : undefined,
        },
        ...(calendarName !== null
          ? [
              {
                type: 'Calendar' as const,
                id: calId,
                attributes: {
                  name: calendarName,
                  description: 'secret calendar copy',
                  color: '#000000',
                },
              },
            ]
          : []),
      ],
    };
  }

  it('uses name fallback when calendar ID differs but name matches a public category', () => {
    const payload = normalizeEventInstancesDocument(
      minimalDoc('brand-new-id', '  FBC Rogers Collaboration  ', 'brand-new-id'),
      { month: null, startsAtGte: null, startsAtLte: null },
    );
    expect(payload.events[0]?.category).toBe('FBC Rogers Collaboration');
  });

  it('defaults missing calendar to Gospel Community Church', () => {
    const payload = normalizeEventInstancesDocument(minimalDoc(undefined, null), {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events[0]?.category).toBe('Gospel Community Church');
  });

  it('maps Women’s and Students ministry calendar IDs to their categories', () => {
    const women = normalizeEventInstancesDocument(minimalDoc('196796', "Women's Ministry"), {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(women.events[0]?.category).toBe("Women's Ministry");
    const students = normalizeEventInstancesDocument(
      minimalDoc('196797', 'Students/Kids Ministry'),
      { month: null, startsAtGte: null, startsAtLte: null },
    );
    expect(students.events[0]?.category).toBe('Students/Kids Ministry');
  });
});

describe('normalizeEventInstancesDocument — documented PCO attribute names', () => {
  const liveDoc = documentedAttributesFixture as PcoJsonApiDocument;

  it('prefers instance name for title and instance church_center_url for link', () => {
    const payload = normalizeEventInstancesDocument(liveDoc, {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events).toHaveLength(1);
    expect(payload.events[0]?.title).toBe('Jan 3 — 10:00 AM service');
    expect(payload.events[0]?.churchCenterUrl).toBe(
      'https://example.churchcenter.com/calendar/event-instance/live-inst-1',
    );
    expect(payload.events[0]?.description).toBe('Communion and congregational singing.');
    expect(payload.events[0]?.imageUrl).toBe('https://cdn.example.com/events/worship.jpg');
    expect(payload.events[0]?.summary).toBe('Weekly worship');
    expect(payload.events[0]?.kind).toBeNull();
  });

  it('falls back to Event title when instance and Event lack name (legacy fixtures)', () => {
    const payload = normalizeEventInstancesDocument(fixtureDoc as PcoJsonApiDocument, {
      month: '2026-12',
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events[0]?.title).toBe('Lenten reading group');
  });
});

describe('normalizeEventInstancesDocument — sparse fieldset regression', () => {
  it('drops every instance when EventInstance has no relationships (pre-fix PCO shape)', () => {
    const sparseDoc = sparseNoRelationshipsFixture as PcoJsonApiDocument;
    const payload = normalizeEventInstancesDocument(sparseDoc, {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events).toEqual([]);
  });
});

describe('normalizeEventInstancesDocument — merged event and instance tags', () => {
  const taggedDoc = withEventTagsFixture as PcoJsonApiDocument;

  it('normalizes public instances and merges tags from instance and parent Event', () => {
    const payload = normalizeEventInstancesDocument(taggedDoc, {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events.map((e) => e.id)).toEqual(['inst-worship', 'inst-class']);
    const worship = payload.events.find((e) => e.id === 'inst-worship');
    expect(worship?.tagNames).toEqual(['Sunday AM', 'Worship Gatherings']);
    const formation = payload.events.find((e) => e.id === 'inst-class');
    expect(formation?.tagNames).toEqual(['Formation / Classes']);
  });

  it('excludes link_only and not visible_in_church_center events', () => {
    const payload = normalizeEventInstancesDocument(taggedDoc, {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(payload.events.some((e) => e.title.includes('Hidden link'))).toBe(false);
    expect(payload.events.some((e) => e.title.includes('Tuesday'))).toBe(false);
  });

  it('keeps allowlisted keys only on normalized events', () => {
    const payload = normalizeEventInstancesDocument(taggedDoc, {
      month: null,
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(() => assertAllowlistedKeys(payload)).not.toThrow();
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
      category: 'Gospel Community Church',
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
      category: 'Gospel Community Church',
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
