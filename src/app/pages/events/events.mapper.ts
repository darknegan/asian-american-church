import { CHURCH_IMAGES } from '../../shared/church-assets';

import type { PcoEventDto, PcoEventsApiResponse } from './events-api.types';
import { categoryFromPcoTags } from './events-tag-map';
import type { ChurchEvent, EventGroup, FeaturedEvent } from './events.models';

const DISPLAY_TIMEZONE = 'America/Los_Angeles';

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

function formatTimeRange(startsAt: string, endsAt: string): string {
  const start = timeFmt.format(new Date(startsAt));
  if (!endsAt) return start;
  const end = timeFmt.format(new Date(endsAt));
  return `${start} – ${end}`;
}

function fallbackImage(category: ChurchEvent['category']): string {
  switch (category) {
    case 'Family':
      return CHURCH_IMAGES.eventB;
    case 'Youth':
      return CHURCH_IMAGES.youth;
    case 'Outreach':
      return CHURCH_IMAGES.outreach;
    case 'Formation':
      return CHURCH_IMAGES.gallery07;
    case 'Worship':
    default:
      return CHURCH_IMAGES.worship;
  }
}

function mapEvent(dto: PcoEventDto): ChurchEvent {
  const category = categoryFromPcoTags(dto.tagNames);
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

export function pickFeaturedFromDtos(dtos: readonly PcoEventDto[], mapped: readonly ChurchEvent[]): FeaturedEvent | null {
  const featuredDto = dtos.find((d) => d.featured);
  if (featuredDto) {
    const match = mapped.find((e) => e.id === featuredDto.id);
    if (match) return { ...match };
  }
  const first = mapped[0];
  return first ? { ...first } : null;
}

function startOfWeek(d: Date): Date {
  const copy = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = copy.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setUTCDate(copy.getUTCDate() + diff);
  return copy;
}

function endOfWeek(d: Date): Date {
  const start = startOfWeek(d);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  return end;
}

function formatRange(start: Date, end: Date): string {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: DISPLAY_TIMEZONE,
    month: 'long',
    day: 'numeric',
  });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function groupEventsForMonth(
  events: readonly ChurchEvent[],
  month: { year: number; month: number },
): readonly EventGroup[] {
  if (events.length === 0) return [];

  const anchor = new Date(Date.UTC(month.year, month.month - 1, 15));
  const thisWeekStart = startOfWeek(anchor);
  const thisWeekEnd = endOfWeek(anchor);
  const nextWeekStart = new Date(thisWeekStart);
  nextWeekStart.setUTCDate(nextWeekStart.getUTCDate() + 7);
  const nextWeekEnd = new Date(thisWeekEnd);
  nextWeekEnd.setUTCDate(nextWeekEnd.getUTCDate() + 7);

  const buckets: { label: string; range: string; items: ChurchEvent[] }[] = [
    {
      label: 'This week',
      range: formatRange(thisWeekStart, thisWeekEnd),
      items: [],
    },
    {
      label: 'Next week',
      range: formatRange(nextWeekStart, nextWeekEnd),
      items: [],
    },
    {
      label: `Later in ${monthShortFmt.format(anchor)}`,
      range: formatRange(nextWeekEnd, new Date(Date.UTC(month.year, month.month, 0))),
      items: [],
    },
  ];

  for (const ev of events) {
    const start = new Date(ev.startsAt);
    if (start >= thisWeekStart && start <= thisWeekEnd) {
      buckets[0].items.push(ev);
    } else if (start >= nextWeekStart && start <= nextWeekEnd) {
      buckets[1].items.push(ev);
    } else {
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

export function mapPcoResponse(
  response: PcoEventsApiResponse,
  month: { year: number; month: number },
): {
  events: readonly ChurchEvent[];
  groups: readonly EventGroup[];
  featured: FeaturedEvent | null;
} {
  const events = response.events.map(mapEvent);
  return {
    events,
    groups: groupEventsForMonth(events, month),
    featured: pickFeaturedFromDtos(response.events, events),
  };
}

export function rsvpUrl(event: ChurchEvent): string | null {
  return event.registrationUrl ?? event.churchCenterUrl ?? null;
}