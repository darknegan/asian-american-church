/** Rogers, AR — Gospel Community Church */
export const DISPLAY_TIMEZONE = 'America/Chicago';

export interface ChicagoYmd {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface ChicagoLocalParts {
  readonly year: string;
  readonly month: string;
  readonly day: string;
  readonly hour: string;
  readonly minute: string;
  readonly weekday: string;
  readonly date: string;
}

const datePartFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  weekday: 'short',
});

export const dateNumFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  day: 'numeric',
});

export const monthShortFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  month: 'short',
});

export const dateLongFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

const timeFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  hour: 'numeric',
  minute: '2-digit',
});

const rangeDayFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  month: 'long',
  day: 'numeric',
});

export function chicagoYmdFromIso(iso: string): ChicagoYmd {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DISPLAY_TIMEZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso));
  const read = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');
  return { year: read('year'), month: read('month'), day: read('day') };
}

function chicagoYmdFromInstant(instant: Date): ChicagoYmd {
  return chicagoYmdFromIso(instant.toISOString());
}

export function ymdOrdinal(ymd: ChicagoYmd): number {
  return ymd.year * 10_000 + ymd.month * 100 + ymd.day;
}

function instantForChicagoDate(ymd: ChicagoYmd): Date {
  let t = Date.UTC(ymd.year, ymd.month - 1, ymd.day, 18, 0, 0);
  for (let i = 0; i < 48; i += 1) {
    const p = chicagoYmdFromInstant(new Date(t));
    if (p.year === ymd.year && p.month === ymd.month && p.day === ymd.day) {
      return new Date(t);
    }
    const deltaDays = ymd.day - p.day + (ymd.month - p.month) * 31 + (ymd.year - p.year) * 372;
    t += deltaDays * 86_400_000;
  }
  return new Date(t);
}

export function addChicagoDays(ymd: ChicagoYmd, days: number): ChicagoYmd {
  const t = instantForChicagoDate(ymd).getTime() + days * 86_400_000;
  return chicagoYmdFromInstant(new Date(t));
}

export function chicagoLocalParts(iso: string): ChicagoLocalParts {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: DISPLAY_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'long',
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return {
    year: parts['year'] ?? '',
    month: parts['month'] ?? '',
    day: parts['day'] ?? '',
    hour: parts['hour'] ?? '',
    minute: parts['minute'] ?? '',
    weekday: parts['weekday'] ?? '',
    date: `${parts['year']}-${parts['month']}-${parts['day']}`,
  };
}

export function formatChicagoTime(iso: string): string {
  return timeFmt.format(new Date(iso));
}

export function formatTimeRange(startsAt: string, endsAt: string): string {
  const start = formatChicagoTime(startsAt);
  if (!endsAt) {
    return start;
  }
  return `${start} – ${formatChicagoTime(endsAt)}`;
}

export function formatShortChicagoDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: DISPLAY_TIMEZONE,
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso));
}

export function formatLongChicagoDate(iso: string): string {
  return dateLongFmt.format(new Date(iso));
}

export function formatMonthYear(ref: { year: number; month: number }): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(ref.year, ref.month - 1, 1)));
}

export function formatMonthOnly(ref: { year: number; month: number }): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
  }).format(new Date(Date.UTC(ref.year, ref.month - 1, 1)));
}

export function isInSelectedChicagoMonth(
  startsAt: string,
  month: { year: number; month: number },
): boolean {
  const ymd = chicagoYmdFromIso(startsAt);
  return ymd.year === month.year && ymd.month === month.month;
}

export function eventEndedAt(isoEndsAt: string | null, isoStartsAt: string): string {
  return isoEndsAt && isoEndsAt.length > 0 ? isoEndsAt : isoStartsAt;
}

export function isEventPast(
  startsAt: string,
  endsAt: string,
  now: Date,
): boolean {
  const endIso = eventEndedAt(endsAt, startsAt);
  return new Date(endIso).getTime() < now.getTime();
}

/** For date block weekday/day/month fields on a ChurchEvent row. */
export function formatEventDateFields(startsAt: string): {
  day: string;
  date: string;
  month: string;
  dateLabel: string;
} {
  const starts = new Date(startsAt);
  return {
    day: datePartFmt.format(starts),
    date: dateNumFmt.format(starts),
    month: monthShortFmt.format(starts),
    dateLabel: dateLongFmt.format(starts),
  };
}