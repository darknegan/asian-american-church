import { Observable, of } from 'rxjs';
import { catchError, concatMap } from 'rxjs/operators';

import type { EventsMonthViewModel } from './events.service';

export const EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX = 3;

export interface MonthRef {
  readonly year: number;
  readonly month: number;
}

export function shiftMonth(current: MonthRef, delta: number): MonthRef {
  const d = new Date(current.year, current.month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export type LoadMonthFn = (year: number, month: number) => Observable<EventsMonthViewModel>;

/**
 * Picks the month to show on first visit: the current month, or the first following month
 * (within {@link maxLookahead}) that has at least one public event.
 */
export function resolveInitialDisplayMonth(
  loadMonth: LoadMonthFn,
  start: MonthRef,
  maxLookahead: number = EVENTS_EMPTY_MONTH_LOOKAHEAD_MAX,
): Observable<MonthRef> {
  return loadMonth(start.year, start.month).pipe(
    concatMap((firstVm) => {
      if (firstVm.events.length > 0) {
        return of(start);
      }
      return scanAheadForEvents(loadMonth, start, start, maxLookahead);
    }),
    catchError(() => of(start)),
  );
}

function scanAheadForEvents(
  loadMonth: LoadMonthFn,
  start: MonthRef,
  cursor: MonthRef,
  remaining: number,
): Observable<MonthRef> {
  if (remaining <= 0) {
    return of(start);
  }
  const next = shiftMonth(cursor, 1);
  return loadMonth(next.year, next.month).pipe(
    concatMap((vm) => {
      if (vm.events.length > 0) {
        return of(next);
      }
      return scanAheadForEvents(loadMonth, start, next, remaining - 1);
    }),
    catchError(() => of(start)),
  );
}