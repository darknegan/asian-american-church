import { Observable, of } from 'rxjs';
import { catchError, concatMap } from 'rxjs/operators';

import { isEventPast } from './events-chicago';
import type { ChurchEvent } from './events.models';
import type { EventsMonthViewModel } from './events.service';

export const EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX = 3;

export interface MonthRef {
  readonly year: number;
  readonly month: number;
}

export interface InitialDisplayMonthResolution {
  readonly month: MonthRef;
  /**
   * View model from the lookup that chose {@link month}. When set, the calendar
   * can render without repeating that HTTP request. Null forces a fresh fetch
   * (e.g. when the initial request failed).
   */
  readonly prefetchedView: EventsMonthViewModel | null;
  /** Seed month when the UI auto-advanced because it had no upcoming events left; null otherwise. */
  readonly autoAdvancedFrom: MonthRef | null;
}

export type NowProvider = () => Date;

export function shiftMonth(current: MonthRef, delta: number): MonthRef {
  const d = new Date(current.year, current.month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export type LoadMonthFn = (year: number, month: number) => Observable<EventsMonthViewModel>;

/** True when at least one occurrence in the month has not ended yet (America/Chicago end rule). */
export function hasRemainingUpcomingEvents(
  events: readonly ChurchEvent[],
  now: Date,
): boolean {
  return events.some((event) => !isEventPast(event.startsAt, event.endsAt, now));
}

/**
 * Picks the month to show on first visit: the current month, or the first following month
 * (within {@link maxLookahead}) that has at least one event (any occurrence). The current
 * month is kept only when it still has at least one upcoming occurrence.
 */
export function resolveInitialDisplayMonth(
  loadMonth: LoadMonthFn,
  start: MonthRef,
  maxLookahead: number = EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX,
  nowProvider: NowProvider = () => new Date(),
): Observable<InitialDisplayMonthResolution> {
  const now = nowProvider();
  return loadMonth(start.year, start.month).pipe(
    concatMap((firstVm) => {
      if (hasRemainingUpcomingEvents(firstVm.events, now)) {
        return of({ month: start, prefetchedView: firstVm, autoAdvancedFrom: null });
      }
      return scanAheadForEvents(loadMonth, start, firstVm, start, maxLookahead);
    }),
    catchError(() => of({ month: start, prefetchedView: null, autoAdvancedFrom: null })),
  );
}

function scanAheadForEvents(
  loadMonth: LoadMonthFn,
  start: MonthRef,
  emptyStartVm: EventsMonthViewModel,
  cursor: MonthRef,
  remaining: number,
): Observable<InitialDisplayMonthResolution> {
  if (remaining <= 0) {
    return of({ month: start, prefetchedView: emptyStartVm, autoAdvancedFrom: null });
  }
  const next = shiftMonth(cursor, 1);
  return loadMonth(next.year, next.month).pipe(
    concatMap((vm) => {
      if (vm.events.length > 0) {
        return of({
          month: next,
          prefetchedView: vm,
          autoAdvancedFrom: sameMonthRef(next, start) ? null : start,
        });
      }
      return scanAheadForEvents(loadMonth, start, emptyStartVm, next, remaining - 1);
    }),
    catchError(() => of({ month: start, prefetchedView: emptyStartVm, autoAdvancedFrom: null })),
  );
}

export function monthRefKey(ref: MonthRef): string {
  return `${ref.year}-${ref.month}`;
}

export function sameMonthRef(a: MonthRef, b: MonthRef): boolean {
  return a.year === b.year && a.month === b.month;
}