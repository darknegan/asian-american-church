/** Rogers, AR church — calendar boundaries for month filtering. */
export const CHICAGO_TZ = 'America/Chicago';

export interface ChicagoYmd {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const MONTH_KEY_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isValidMonthKey(month: string): boolean {
  return MONTH_KEY_RE.test(month);
}

export function parseMonthKey(month: string): { year: number; month: number } | null {
  const match = MONTH_KEY_RE.exec(month);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) };
}

export function isValidIsoDateTime(value: string): boolean {
  const t = Date.parse(value);
  return Number.isFinite(t);
}

export function chicagoYmdFromIso(iso: string): ChicagoYmd {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CHICAGO_TZ,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso));
  const read = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');
  return { year: read('year'), month: read('month'), day: read('day') };
}

function chicagoHms(instant: Date): { hour: number; minute: number; second: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CHICAGO_TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(instant);
  const read = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');
  return { hour: read('hour'), minute: read('minute'), second: read('second') };
}

function compareYmd(a: ChicagoYmd, b: ChicagoYmd): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

/** `00:00:00.000` on the given calendar day in `America/Chicago`, as a UTC instant. */
export function chicagoMidnightInstant(year: number, month: number, day: number): Date {
  const target: ChicagoYmd = { year, month, day };
  let t = Date.UTC(year, month - 1, day, 6, 0, 0, 0);

  for (let i = 0; i < 96; i += 1) {
    const probe = new Date(t);
    const ymd = chicagoYmdFromIso(probe.toISOString());
    const cmp = compareYmd(ymd, target);

    if (cmp < 0) {
      t += 3_600_000;
      continue;
    }
    if (cmp > 0) {
      t -= 3_600_000;
      continue;
    }

    const { hour, minute, second } = chicagoHms(probe);
    if (hour === 0 && minute === 0 && second === 0) {
      return probe;
    }
    t -= (hour * 3_600 + minute * 60 + second) * 1_000;
  }

  throw new Error(`Could not resolve Chicago midnight for ${year}-${month}-${day}`);
}

export function isInstantInChicagoMonth(
  iso: string,
  year: number,
  month: number,
): boolean {
  const ymd = chicagoYmdFromIso(iso);
  return ymd.year === year && ymd.month === month;
}

/** Inclusive Chicago month window as UTC ISO instants for PCO `where[starts_at]` queries. */
export function chicagoMonthRangeIso(year: number, month: number): {
  startsAtGte: string;
  startsAtLte: string;
} {
  const startsAtGte = chicagoMidnightInstant(year, month, 1).toISOString();
  const nextMonth =
    month === 12
      ? { year: year + 1, month: 1 }
      : { year, month: month + 1 };
  const endExclusive = chicagoMidnightInstant(nextMonth.year, nextMonth.month, 1).getTime();
  const startsAtLte = new Date(endExclusive - 1).toISOString();
  return { startsAtGte, startsAtLte };
}