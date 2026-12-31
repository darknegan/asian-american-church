import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';

import type { EventsMonthViewModel } from './events.service';
import {
  EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX,
  type InitialDisplayMonthResolution,
  resolveInitialDisplayMonth,
} from './events-initial-month';

function emptyVm(): EventsMonthViewModel {
  return { events: [] };
}

function vmWithEvents(count: number): EventsMonthViewModel {
  const events = Array.from({ length: count }, (_, i) => ({
    id: `e-${i}`,
    eventId: `ev-${i}`,
    category: 'Gospel Community Church' as const,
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
    startsAt: '2027-01-01T16:00:00Z',
    endsAt: '2027-01-01T17:00:00Z',
    registrationUrl: null,
    churchCenterUrl: null,
  }));
  return { events };
}

function resolve(
  loadMonth: (year: number, month: number) => Observable<EventsMonthViewModel>,
  start: { year: number; month: number },
  maxLookahead?: number,
): Promise<InitialDisplayMonthResolution> {
  return new Promise((resolvePromise, reject) => {
    resolveInitialDisplayMonth(loadMonth, start, maxLookahead).subscribe({
      next: resolvePromise,
      error: reject,
    });
  });
}

describe('resolveInitialDisplayMonth', () => {
  const december2026 = { year: 2026, month: 12 };
  const january2027 = { year: 2027, month: 1 };

  it('stays on the current month when it has events', async () => {
    const loads: string[] = [];
    const loadMonth = (year: number, month: number) => {
      loads.push(`${year}-${month}`);
      return of(vmWithEvents(2));
    };

    const result = await resolve(loadMonth, december2026);

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView?.events.length).toBe(2);
    expect(result.autoAdvancedFrom).toBeNull();
    expect(loads).toEqual(['2026-12']);
  });

  it('advances to the next month that has events', async () => {
    const loads: string[] = [];
    const loadMonth = (year: number, month: number) => {
      loads.push(`${year}-${month}`);
      if (year === 2026 && month === 12) return of(emptyVm());
      if (year === 2027 && month === 1) return of(vmWithEvents(15));
      return of(emptyVm());
    };

    const result = await resolve(loadMonth, december2026);

    expect(result.month).toEqual(january2027);
    expect(result.prefetchedView?.events.length).toBe(15);
    expect(result.autoAdvancedFrom).toEqual(december2026);
    expect(loads).toEqual(['2026-12', '2027-1']);
  });

  it('stays on the current month when lookahead months are empty', async () => {
    const loadMonth = () => of(emptyVm());

    const result = await resolve(loadMonth, december2026, EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX);

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView?.events.length).toBe(0);
  });

  it('falls back to the current month when the API errors during lookahead', async () => {
    const loadMonth = (year: number, month: number) => {
      if (year === 2026 && month === 12) return of(emptyVm());
      return throwError(() => new Error('network'));
    };

    const result = await resolve(loadMonth, december2026);

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView?.events.length).toBe(0);
  });

  it('falls back to the current month when the first load errors', async () => {
    const loadMonth = () => throwError(() => new Error('network'));

    const result = await resolve(loadMonth, december2026);

    expect(result.month).toEqual(december2026);
    expect(result.prefetchedView).toBeNull();
  });

  it('checks at most maxLookahead months after the current month', async () => {
    const loads: string[] = [];
    const loadMonth = (year: number, month: number) => {
      loads.push(`${year}-${month}`);
      return of(emptyVm());
    };

    await resolve(loadMonth, december2026, 3);

    expect(loads).toEqual(['2026-12', '2027-1', '2027-2', '2027-3']);
  });
});