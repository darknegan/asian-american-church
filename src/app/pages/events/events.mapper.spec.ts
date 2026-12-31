import { describe, expect, it } from 'vitest';

import type { PcoEventDto, PcoEventsApiResponse } from './events-api.types';
import { mapPcoResponse } from './events.mapper';

function dto(partial: Partial<PcoEventDto> & Pick<PcoEventDto, 'id' | 'startsAt'>): PcoEventDto {
  return {
    eventId: partial.eventId ?? partial.id,
    title: partial.title ?? 'Event',
    summary: null,
    description: partial.description ?? '',
    location: partial.location ?? 'Sanctuary',
    imageUrl: null,
    kind: 'Event',
    endsAt: partial.endsAt ?? partial.startsAt,
    featured: partial.featured ?? false,
    registrationUrl: null,
    churchCenterUrl: null,
    tagNames: partial.tagNames ?? [],
    category: partial.category ?? 'Gospel Community Church',
    ...partial,
  };
}

describe('mapPcoResponse', () => {
  it('maps eventId and omits fallback images', () => {
    const response: PcoEventsApiResponse = {
      events: [
        dto({
          id: 'inst-1',
          eventId: 'parent-99',
          startsAt: '2026-12-20T16:00:00Z',
          endsAt: '2026-12-20T18:00:00Z',
          imageUrl: null,
        }),
      ],
      meta: { from: null, to: null, month: '2026-12' },
    };
    const vm = mapPcoResponse(response, { year: 2026, month: 12 });
    expect(vm.events[0]?.eventId).toBe('parent-99');
    expect(vm.events[0]?.imageUrl).toBeNull();
  });

  it('counts only events in the selected Chicago month', () => {
    const response: PcoEventsApiResponse = {
      events: [
        dto({
          id: 'may-late',
          title: 'Late May service',
          startsAt: '2025-06-01T00:30:00.000Z',
          endsAt: '2025-06-01T01:30:00.000Z',
        }),
        dto({
          id: 'june',
          title: 'June service',
          startsAt: '2025-06-02T16:00:00.000Z',
          endsAt: '2025-06-02T17:00:00.000Z',
        }),
      ],
      meta: { from: null, to: null, month: '2025-05' },
    };
    const vm = mapPcoResponse(response, { year: 2025, month: 5 });
    expect(vm.events.map((e) => e.id)).toEqual(['may-late']);
  });

  it('formats Sunday worship on a Sunday in America/Chicago', () => {
    const response: PcoEventsApiResponse = {
      events: [
        dto({
          id: '1003',
          title: 'Sunday worship & communion',
          startsAt: '2026-12-20T16:00:00Z',
          endsAt: '2026-12-20T18:00:00Z',
          category: 'Gospel Community Church',
        }),
      ],
      meta: { from: null, to: null, month: '2026-12' },
    };

    const vm = mapPcoResponse(response, { year: 2026, month: 12 });
    const worship = vm.events[0];
    expect(worship?.day.toLowerCase()).toMatch(/^sun/);
    expect(worship?.date).toBe('20');
    expect(worship?.dateLabel).toContain('Sunday');
    expect(worship?.category).toBe('Gospel Community Church');
  });

  it('uses API category and defaults unknown values to Gospel Community Church', () => {
    const response: PcoEventsApiResponse = {
      events: [
        dto({
          id: 'equip',
          startsAt: '2026-12-10T17:00:00Z',
          category: 'Equip Courses',
        }),
        dto({
          id: 'bad',
          startsAt: '2026-12-11T17:00:00Z',
          category: 'Legacy Worship',
        }),
      ],
      meta: { from: null, to: null, month: '2026-12' },
    };
    const vm = mapPcoResponse(response, { year: 2026, month: 12 });
    expect(vm.events.find((e) => e.id === 'equip')?.category).toBe('Equip Courses');
    expect(vm.events.find((e) => e.id === 'bad')?.category).toBe('Gospel Community Church');
  });
});