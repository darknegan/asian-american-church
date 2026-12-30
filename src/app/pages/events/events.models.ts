/** Planning Center calendar categories shown on /events (fixed order). */
export const EVENT_CATEGORIES = [
  'Gospel Community Church',
  'FBC Rogers Collaboration',
  'Equip Courses',
  "Men's Ministry",
  "Women's Ministry",
  'Students/Kids Ministry',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const DEFAULT_EVENT_CATEGORY: EventCategory = 'Gospel Community Church';

const CATEGORY_TAG_SLUGS: Readonly<Record<EventCategory, string>> = {
  'Gospel Community Church': 'gcc',
  'FBC Rogers Collaboration': 'fbc',
  'Equip Courses': 'equip',
  "Men's Ministry": 'mens',
  "Women's Ministry": 'womens',
  'Students/Kids Ministry': 'students-kids',
};

export function parseEventCategory(value: string | undefined | null): EventCategory {
  if (value && (EVENT_CATEGORIES as readonly string[]).includes(value)) {
    return value as EventCategory;
  }
  return DEFAULT_EVENT_CATEGORY;
}

/** CSS modifier slug — never derived from display names (slashes, apostrophes, etc.). */
export function categoryTagSlug(category: EventCategory): string {
  return CATEGORY_TAG_SLUGS[category];
}

export interface ChurchEvent {
  readonly id: string;
  readonly category: EventCategory;
  readonly day: string;
  readonly date: string;
  readonly month: string;
  readonly dateLabel: string;
  readonly timeRange: string;
  readonly location: string;
  readonly title: string;
  readonly description: string;
  readonly imageSrc: string;
  readonly alt: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly registrationUrl: string | null;
  readonly churchCenterUrl: string | null;
}

export interface EventGroup {
  readonly label: string;
  readonly range: string;
  readonly events: readonly ChurchEvent[];
}

export type FeaturedEvent = ChurchEvent;

export interface CategoryFilter {
  readonly id: 'all' | EventCategory;
  readonly label: string;
  readonly count: number;
}