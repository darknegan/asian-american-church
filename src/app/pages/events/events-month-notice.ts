import { formatMonthOnly, formatMonthYear } from './events-chicago';
import type { MonthRef } from './events-initial-month';

/** Notice copy when the calendar auto-advanced from an empty seed month. */
export function formatAutoAdvanceNotice(from: MonthRef, showing: MonthRef): string {
  return `No events left in ${formatMonthOnly(from)}. Showing ${formatMonthYear(showing)}.`;
}