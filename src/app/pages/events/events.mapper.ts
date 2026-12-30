import { CHURCH_IMAGES } from '../../shared/church-assets';

import type { PcoEventDto, PcoEventsApiResponse } from './events-api.types';
import {
  type ChurchEvent,
  type EventGroup,
  type EventCategory,
  type FeaturedEvent,
  parseEventCategory,
} from './events.models';

/** Rogers, AR — Gospel Community Church */
const DISPLAY_TIMEZONE = 'America/Chicago';

interface ChicagoYmd {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const datePartFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  weekday: 'short',
});

const dateNumFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  day: 'numeric',
});

const monthShortFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_TIMEZONE,
  month: 'short',
});

const dateLongFmt = new Intl.DateTimeFormat('en-US', {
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

function chicagoYmdFromIso(iso: string): ChicagoYmd {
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

function ymdOrdinal(ymd: ChicagoYmd): number {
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

function addChicagoDays(ymd: ChicagoYmd, days: number): ChicagoYmd {
  const t = instantForChicagoDate(ymd).getTime() + days * 86_400_000;
  return chicagoYmdFromInstant(new Date(t));
}

function chicagoWeekdaySundayZero(iso: string): number {
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: DISPLAY_TIMEZONE,
    weekday: 'short',
  }).format(new Date(iso));
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[label] ?? 0;
}

function mondayOfWeekContaining(ymd: ChicagoYmd): ChicagoYmd {
  const iso = instantForChicagoDate(ymd).toISOString();
  const dow = chicagoWeekdaySundayZero(iso);
  const diff = dow === 0 ? -6 : 1 - dow;
  return addChicagoDays(ymd, diff);
}

function lastDayOfGregorianMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function formatChicagoRange(start: ChicagoYmd, end: ChicagoYmd): string {
  const s = instantForChicagoDate(start);
  const e = instantForChicagoDate(end);
  return `${rangeDayFmt.format(s)} – ${rangeDayFmt.format(e)}`;
}

function referenceChicagoYmd(month: { year: number; month: number }): ChicagoYmd {
  const today = chicagoYmdFromInstant(new Date());
  if (today.year === month.year && today.month === month.month) {
    return today;
  }
  return { year: month.year, month: month.month, day: 15 };
}

function formatTimeRange(startsAt: string, endsAt: string): string {
  const start = timeFmt.format(new Date(startsAt));
  if (!endsAt) return start;
  const end = timeFmt.format(new Date(endsAt));
  return `${start} – ${end}`;
}

function fallbackImage(category: EventCategory): string {
  switch (category) {
    case 'FBC Rogers Collaboration':
      return CHURCH_IMAGES.communityA;
    case 'Equip Courses':
      return CHURCH_IMAGES.gallery07;
    case "Men's Ministry":
      return CHURCH_IMAGES.prayer;
    case "Women's Ministry":
      return CHURCH_IMAGES.fellowship;
    case 'Students/Kids Ministry':
      return CHURCH_IMAGES.youth;
    case 'Gospel Community Church':
    default:
      return CHURCH_IMAGES.worship;
  }
}

function mapEvent(dto: PcoEventDto): ChurchEvent {
  const category = parseEventCategory(dto.category);
  const starts = new Date(dto.startsAt);
  return {
    id: dto.id,
    category,
    day: datePartFmt.format(starts),
    date: dateNumFmt.format(starts),
    month: monthShortFmt.format(starts),
    dateLabel: dateLongFmt.format(starts),
    timeRange: formatTimeRange(dto.startsAt, dto.endsAt),
    location: dto.location ?? 'TBA',
    title: dto.title,
    description: dto.description ?? dto.summary ?? '',
    imageSrc: dto.imageUrl ?? fallbackImage(category),
    alt: `${dto.title} — ${category} event`,
    startsAt: dto.startsAt,
    endsAt: dto.endsAt,
    registrationUrl: dto.registrationUrl,
    churchCenterUrl: dto.churchCenterUrl,
  };
}

export function pickFeaturedFromDtos(
  dtos: readonly PcoEventDto[],
  mapped: readonly ChurchEvent[],
): FeaturedEvent | null {
  const featuredDto = dtos.find((d) => d.featured);
  if (featuredDto) {
    const match = mapped.find((e) => e.id === featuredDto.id);
    if (match) return { ...match };
  }
  const first = mapped[0];
  return first ? { ...first } : null;
}

export function groupEventsForMonth(
  events: readonly ChurchEvent[],
  month: { year: number; month: number },
): readonly EventGroup[] {
  if (events.length === 0) return [];

  const ref = referenceChicagoYmd(month);
  const thisMonday = mondayOfWeekContaining(ref);
  const thisSunday = addChicagoDays(thisMonday, 6);
  const nextMonday = addChicagoDays(thisMonday, 7);
  const nextSunday = addChicagoDays(thisSunday, 7);

  const monthFirst: ChicagoYmd = { year: month.year, month: month.month, day: 1 };
  const monthLast: ChicagoYmd = {
    year: month.year,
    month: month.month,
    day: lastDayOfGregorianMonth(month.year, month.month),
  };

  const thisMonOrd = ymdOrdinal(thisMonday);
  const thisSunOrd = ymdOrdinal(thisSunday);
  const nextMonOrd = ymdOrdinal(nextMonday);
  const nextSunOrd = ymdOrdinal(nextSunday);
  const monthFirstOrd = ymdOrdinal(monthFirst);
  const monthLastOrd = ymdOrdinal(monthLast);

  const monthShort = monthShortFmt.format(instantForChicagoDate(monthFirst));

  const earlierEnd = addChicagoDays(thisMonday, -1);
  const laterStart = addChicagoDays(nextSunday, 1);

  const buckets: { label: string; range: string; items: ChurchEvent[] }[] = [
    {
      label: `Earlier in ${monthShort}`,
      range: formatChicagoRange(monthFirst, earlierEnd),
      items: [],
    },
    {
      label: 'This week',
      range: formatChicagoRange(thisMonday, thisSunday),
      items: [],
    },
    {
      label: 'Next week',
      range: formatChicagoRange(nextMonday, nextSunday),
      items: [],
    },
    {
      label: `Later in ${monthShort}`,
      range: formatChicagoRange(laterStart, monthLast),
      items: [],
    },
  ];

  const sorted = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  for (const ev of sorted) {
    const ymd = chicagoYmdFromIso(ev.startsAt);
    const ord = ymdOrdinal(ymd);
    if (ord < monthFirstOrd || ord > monthLastOrd) continue;

    if (ord < thisMonOrd) {
      buckets[0].items.push(ev);
    } else if (ord >= thisMonOrd && ord <= thisSunOrd) {
      buckets[1].items.push(ev);
    } else if (ord >= nextMonOrd && ord <= nextSunOrd) {
      buckets[2].items.push(ev);
    } else if (ord > nextSunOrd) {
      buckets[3].items.push(ev);
    } else {
      // Days between thisSunday and nextMonday (should not happen for contiguous weeks)
      buckets[2].items.push(ev);
    }
  }

  return buckets
    .filter((b) => b.items.length > 0)
    .map((b) => ({
      label: b.label,
      range: b.range,
      events: b.items,
    }));
}

function isInSelectedChicagoMonth(
  startsAt: string,
  month: { year: number; month: number },
): boolean {
  const ymd = chicagoYmdFromIso(startsAt);
  return ymd.year === month.year && ymd.month === month.month;
}

export function mapPcoResponse(
  response: PcoEventsApiResponse,
  month: { year: number; month: number },
): {
  events: readonly ChurchEvent[];
  groups: readonly EventGroup[];
  featured: FeaturedEvent | null;
} {
  const mapped = response.events.map(mapEvent);
  const events = mapped.filter((ev) => isInSelectedChicagoMonth(ev.startsAt, month));
  const dtosInMonth = response.events.filter((d) =>
    isInSelectedChicagoMonth(d.startsAt, month),
  );
  return {
    events,
    groups: groupEventsForMonth(events, month),
    featured: pickFeaturedFromDtos(dtosInMonth, events),
  };
}

export function rsvpUrl(event: ChurchEvent): string | null {
  const url = event.registrationUrl ?? event.churchCenterUrl ?? null;
  if (!url) return null;
  if (url.startsWith('https://') || url.startsWith('http://')) {
    return url;
  }
  return null;
}