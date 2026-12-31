import type { PcoEventDto, PcoEventsApiResponse } from './events-api.types';
import {
  formatEventDateFields,
  formatTimeRange,
  isInSelectedChicagoMonth,
} from './events-chicago';
import {
  type ChurchEvent,
  type FeaturedEvent,
  parseEventCategory,
} from './events.models';

function mapEvent(dto: PcoEventDto): ChurchEvent {
  const category = parseEventCategory(dto.category);
  const dates = formatEventDateFields(dto.startsAt);
  return {
    id: dto.id,
    eventId: dto.eventId,
    category,
    featured: dto.featured,
    ...dates,
    timeRange: formatTimeRange(dto.startsAt, dto.endsAt),
    location: dto.location,
    title: dto.title,
    description: dto.description ?? dto.summary ?? '',
    imageUrl: dto.imageUrl,
    alt: `${dto.title} — ${category} event`,
    startsAt: dto.startsAt,
    endsAt: dto.endsAt,
    registrationUrl: dto.registrationUrl,
    churchCenterUrl: dto.churchCenterUrl,
  };
}

export function pickFeaturedUpcoming(
  events: readonly ChurchEvent[],
): FeaturedEvent | null {
  const sorted = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const explicit = sorted.find((e) => e.featured);
  const chosen = explicit ?? sorted[0];
  return chosen ? { ...chosen } : null;
}

export function mapPcoResponse(
  response: PcoEventsApiResponse,
  month: { year: number; month: number },
): {
  events: readonly ChurchEvent[];
} {
  const mapped = response.events.map(mapEvent);
  const events = mapped.filter((ev) => isInSelectedChicagoMonth(ev.startsAt, month));
  return { events };
}

export function registrationUrl(event: ChurchEvent): string | null {
  const url = event.registrationUrl ?? null;
  if (!url) {
    return null;
  }
  if (url.startsWith('https://') || url.startsWith('http://')) {
    return url;
  }
  return null;
}

export function churchCenterLink(event: ChurchEvent): string | null {
  const url = event.churchCenterUrl ?? null;
  if (!url) {
    return null;
  }
  if (url.startsWith('https://') || url.startsWith('http://')) {
    return url;
  }
  return null;
}

export function formatLocationLabel(location: string | null): string {
  if (!location) {
    return 'Location to be announced';
  }
  const split = location.indexOf(' - ');
  if (split < 0) {
    return location;
  }
  return `${location.slice(0, split)} · ${location.slice(split + 3)}`;
}