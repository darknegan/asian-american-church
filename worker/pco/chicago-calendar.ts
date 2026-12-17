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

export function isInstantInChicagoMonth(
  iso: string,
  year: number,
  month: number,
): boolean {
  const ymd = chicagoYmdFromIso(iso);
  return ymd.year === year && ymd.month === month;
}

function lastDayOfGregorianMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function instantForChicagoDate(ymd: ChicagoYmd): Date {
  let t = Date.UTC(ymd.year, ymd.month - 1, ymd.day, 18, 0, 0);
  for (let i = 0; i < 48; i += 1) {
    const p = chicagoYmdFromIso(new Date(t).toISOString());
    if (p.year === ymd.year && p.month === ymd.month && p.day === ymd.day) {
      return new Date(t);
    }
    const deltaDays =
      ymd.day - p.day + (ymd.month - p.month) * 31 + (ymd.year - p.year) * 372;
    t += deltaDays * 86_400_000;
  }
  return new Date(t);
}

/** Inclusive Chicago month window as UTC ISO instants for PCO `where[starts_at]` queries. */
export function chicagoMonthRangeIso(year: number, month: number): {
  startsAtGte: string;
  startsAtLte: string;
} {
  const first: ChicagoYmd = { year, month, day: 1 };
  const lastDay = lastDayOfGregorianMonth(year, month);
  const last: ChicagoYmd = { year, month, day: lastDay };
  const start = instantForChicagoDate(first);
  const endBase = instantForChicagoDate(last);
  const end = new Date(endBase.getTime() + 24 * 86_400_000 - 1);
  return { startsAtGte: start.toISOString(), startsAtLte: end.toISOString() };
}