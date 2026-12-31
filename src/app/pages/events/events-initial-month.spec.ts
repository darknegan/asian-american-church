import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChurchEvent } from './events.models';
import type { EventsMonthViewModel } from './events.service';
import {
  EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX,
  hasRemainingUpcomingEvents,
  type InitialDisplayMonthResolution,
  type NowProvider,
  resolveInitialDisplayMonth,
} from './events-initial-month';

const PINNED_NOW = new Date('2026-12-30T18:00:00-06:00');
const pinnedNow: NowProvider = () => new Date(PINNED_NOW);

function emptyVm(): EventsMonthViewModel {
  return { events: [] };
}

function churchEvent(
  partial: Partial<ChurchEvent> & Pick<ChurchEvent, 'id' | 'startsAt' | 'endsAt'>,
): ChurchEvent {
  return {
    eventId: partial.eventId ?? partial.id,
    category: 'Gospel Community Church',
    featured: false,
    day: 'Sun',
    date: '1',
    month: 'Jan',
    dateLabel: 'Sunday, January 1',
    timeRange: '10:00 AM',
    location: 'Sanctuary',
    title: 'Event',
    description: '',
    imageUrl: null,
    alt: 'Event',
    registrationUrl: null,
    churchCenterUrl: null,
    ...partial,
  };
}

function vmWithEvents(events: readonly ChurchEvent[]): EventsMonthViewModel {
  return { events };
}

function vmWithNEvents(count: number, startsAt: string, endsAt: string): EventsMonthViewModel {
  return vmWithEvents(
    Array.from({ length: count }, (_, i) =>
      churchEvent({
        id: `e-${i}`,
        startsAt,
        endsAt,
      }),
    ),
  );
}

function resolve(
  loadMonth: (year: number, month: number) => Observable<EventsMonthViewModel>,
  start: { year: number; month: number },
  maxLookahead?: number,
  nowProvider?: NowProvider,
): Promise<InitialDisplayMonthResolution> {
  return new Promise((resolvePromise, reject) => {
    resolveInitialDisplayMonth(loadMonth, start, maxLookahead, nowProvider).subscribe({
      next: resolvePromise,
      error: reject,
    });
  });
}

describe('hasRemainingUpcomingEvents', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(PINNED_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns false when every occurrence has ended', () => {
    const events = [
      churchEvent({
        id: 'past',
        startsAt: '2026-12-28T16:00:00Z',
        endsAt: '2026-12-28T17:45:00Z',
      }),
    ];
    expect(hasRemainingUpcomingEvents(events, new Date())).toBe(false);
  });

  it('returns true while an occurrence is still in progress', () => {
    const events = [
      churchEvent({
        id: 'live',
        startsAt: '2026-12-30T16:00:00Z',
        endsAt: '2026-12-31T02:00:00Z',
      }),
    ];
    expect(hasRemainingUpcomingEvents(events, new Date())).toBe(true);
  });
});

describe('resolveInitialDisplayMonth', () => {
  const december2026 = { year: 2026, month: 12 };
  const january2027 = { year: 2027, month: 1 };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(PINNED_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays on the current month when it has upcoming events', async () => {
    const loads: string[] = [];
    const loadMonth = (year: number, month: number) => {
      loads.push(`${year}-${month}`);
      return of(
        vmWithNEvents(2, '2026-12-30T16:00:00Z', '2026-12-31T02:00:00Z'),
      );
    };

    const result = await resolve(loadMonth, december2026, undefined, pinnedNow);

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView?.events.length).toBe(2);
    expect(result.autoAdvancedFrom).toBeNull();
    expect(loads).toEqual(['2026-12']);
  });

  it('advances when the current month has only past events', async () => {
    const loads: string[] = [];
    const pastOnly = vmWithEvents([
      churchEvent({
        id: 'gone',
        startsAt: '2026-12-28T16:00:00Z',
        endsAt: '2026-12-28T17:45:00Z',
      }),
    ]);
    const loadMonth = (year: number, month: number) => {
      loads.push(`${year}-${month}`);
      if (year === 2026 && month === 12) return of(pastOnly);
      if (year === 2027 && month === 1) {
        return of(vmWithNEvents(3, '2027-01-03T16:00:00Z', '2027-01-03T17:45:00Z'));
      }
      return of(emptyVm());
    };

    const result = await resolve(loadMonth, december2026, undefined, pinnedNow);

    expect(result.month).toEqual(january2027);
    expect(result.autoAdvancedFrom).toEqual(december2026);
    expect(loads).toEqual(['2026-12', '2027-1']);
  });

  it('does not advance when the current month has an in-progress event', async () => {
    const loads: string[] = [];
    const loadMonth = (year: number, month: number) => {
      loads.push(`${year}-${month}`);
      return of(
        vmWithEvents([
          churchEvent({
            id: 'live',
            startsAt: '2026-12-30T16:00:00Z',
            endsAt: '2026-12-31T02:00:00Z',
          }),
        ]),
      );
    };

    const result = await resolve(loadMonth, december2026, undefined, pinnedNow);

    expect(result.month).toEqual(december2026);
    expect(result.autoAdvancedFrom).toBeNull();
    expect(loads).toEqual(['2026-12']);
  });

  it('does not advance when the current month mixes past and upcoming events', async () => {
    const loadMonth = () =>
      of(
        vmWithEvents([
          churchEvent({
            id: 'past',
            startsAt: '2026-12-20T16:00:00Z',
            endsAt: '2026-12-20T17:45:00Z',
          }),
          churchEvent({
            id: 'future',
            startsAt: '2026-12-31T16:00:00Z',
            endsAt: '2026-12-31T17:45:00Z',
          }),
        ]),
      );

    const result = await resolve(loadMonth, december2026, undefined, pinnedNow);

    expect(result.month).toEqual(december2026);
    expect(result.autoAdvancedFrom).toBeNull();
  });

  it('advances to the next month that has events when the current month is empty', async () => {
    const loads: string[] = [];
    const loadMonth = (year: number, month: number) => {
      loads.push(`${year}-${month}`);
      if (year === 2026 && month === 12) return of(emptyVm());
      if (year === 2027 && month === 1) return of(vmWithNEvents(15, '2027-01-03T16:00:00Z', '2027-01-03T17:45:00Z'));
      return of(emptyVm());
    };

    const result = await resolve(loadMonth, december2026, undefined, pinnedNow);

    expect(result.month).toEqual(january2027);
    expect(result.prefetchedView?.events.length).toBe(15);
    expect(result.autoAdvancedFrom).toEqual(december2026);
    expect(loads).toEqual(['2026-12', '2027-1']);
  });

  it('stays on the current month when only past events exist and lookahead is empty', async () => {
    const pastOnly = vmWithEvents([
      churchEvent({
        id: 'past',
        startsAt: '2026-12-05T17:00:00Z',
        endsAt: '2026-12-05T18:00:00Z',
      }),
    ]);
    const loadMonth = (year: number, month: number) => {
      if (year === 2026 && month === 12) return of(pastOnly);
      return of(emptyVm());
    };

    const result = await resolve(
      loadMonth,
      december2026,
      EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX,
      pinnedNow,
    );

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView?.events.length).toBe(1);
    expect(result.autoAdvancedFrom).toBeNull();
  });

  it('stays on the current month when lookahead months are empty', async () => {
    const loadMonth = () => of(emptyVm());

    const result = await resolve(
      loadMonth,
      december2026,
      EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX,
      pinnedNow,
    );

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView?.events.length).toBe(0);
  });

  it('falls back to the current month when the API errors during lookahead', async () => {
    const loadMonth = (year: number, month: number) => {
      if (year === 2026 && month === 12) return of(emptyVm());
      return throwError(() => new Error('network'));
    };

    const result = await resolve(loadMonth, december2026, undefined, pinnedNow);

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView?.events.length).toBe(0);
  });

  it('falls back to the current month when the first load errors', async () => {
    const loadMonth = () => throwError(() => new Error('network'));

    const result = await resolve(loadMonth, december2026, undefined, pinnedNow);

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView).toBeNull();
  });

  it('checks at most maxLookahead months after the current month', async () => {
    const loads: string[] = [];
    const loadMonth = (year: number, month: number) => {
      loads.push(`${year}-${month}`);
      return of(emptyVm());
    };

    await resolve(loadMonth, december2026, 3, pinnedNow);

    expect(loads).toEqual(['2026-12', '2027-1', '2027-2', '2027-3']);
  });
});