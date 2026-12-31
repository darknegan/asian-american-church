import { describe, expect, it, vi } from 'vitest';

import type { PcoEventDto, PcoEventsApiResponse } from './events-api.types';
import type { ChurchEvent } from './events.models';
import { groupEventsForMonth, mapPcoResponse } from './events.mapper';

function dto(partial: Partial<PcoEventDto> & Pick<PcoEventDto, 'id' | 'startsAt'>): PcoEventDto {
  return {
    eventId: partial.id,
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

function churchEvent(
  partial: Partial<ChurchEvent> & Pick<ChurchEvent, 'id' | 'startsAt'>,
): ChurchEvent {
  return {
    category: 'Gospel Community Church',
    day: 'Sun',
    date: '1',
    month: 'Dec',
    dateLabel: 'Sunday, December 1',
    timeRange: '10:00 AM',
    location: 'Sanctuary',
    title: 'Test',
    description: '',
    imageSrc: '/assets/00-9.webp',
    alt: 'Test',
    endsAt: partial.startsAt,
    registrationUrl: null,
    churchCenterUrl: null,
    ...partial,
  };
}

describe('groupEventsForMonth (America/Chicago)', () => {
  const december2026 = { year: 2026, month: 12 };

  it('places Sunday Dec 20 in “this week” when reference is Dec 17, not “later in Dec”', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T18:00:00Z'));

    const cleanup = churchEvent({
      id: 'cleanup',
      title: 'Neighborhood clean-up & grill',
      startsAt: '2026-12-20T16:00:00Z',
      day: 'Sun',
      date: '20',
    });

    const groups = groupEventsForMonth([cleanup], december2026);
    const labels = groups.map((g) => g.label);
    expect(labels).toContain('This week');
    expect(labels).not.toContain('Later in Dec');
    expect(groups.find((g) => g.label === 'This week')?.events[0]?.id).toBe('cleanup');
    expect(groups.find((g) => g.label === 'This week')?.range).toMatch(/December 14/);
    expect(groups.find((g) => g.label === 'This week')?.range).toMatch(/December 20/);

    vi.useRealTimers();
  });

  it('buckets earlier-in-month events separately from “later in …”', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T18:00:00Z'));

    const early = churchEvent({
      id: 'early',
      startsAt: '2026-12-05T17:00:00Z',
      title: 'First Friday',
    });
    const later = churchEvent({
      id: 'late',
      startsAt: '2026-12-28T17:00:00Z',
      title: 'Year-end gathering',
    });

    const groups = groupEventsForMonth([later, early], december2026);
    expect(groups[0]?.label).toMatch(/^Earlier in/);
    expect(groups[0]?.events.map((e) => e.id)).toEqual(['early']);
    const laterGroup = groups.find((g) => g.label.startsWith('Later in'));
    expect(laterGroup?.events[0]?.id).toBe('late');

    vi.useRealTimers();
  });

  it('keeps Sunday evening worship in the correct week (Chicago calendar day)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T18:00:00Z'));

    const worship = churchEvent({
      id: 'worship',
      title: 'Sunday worship',
      startsAt: '2026-12-20T23:30:00Z',
    });

    const groups = groupEventsForMonth([worship], december2026);
    expect(groups.some((g) => g.label === 'This week' && g.events[0]?.id === 'worship')).toBe(true);

    vi.useRealTimers();
  });

  it('orders events chronologically within each group', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T18:00:00Z'));

    const a = churchEvent({ id: 'a', startsAt: '2026-12-18T20:00:00Z' });
    const b = churchEvent({ id: 'b', startsAt: '2026-12-16T20:00:00Z' });
    const c = churchEvent({ id: 'c', startsAt: '2026-12-19T20:00:00Z' });

    const groups = groupEventsForMonth([c, a, b], december2026);
    const thisWeek = groups.find((g) => g.label === 'This week');
    expect(thisWeek?.events.map((e) => e.id)).toEqual(['b', 'a', 'c']);

    vi.useRealTimers();
  });
});

describe('mapPcoResponse', () => {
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