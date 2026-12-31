/** Display names exposed as `category` on each normalized event (fixed order for UI). */
export const EVENT_CATEGORY_DISPLAY_NAMES = [
  'Gospel Community Church',
  'FBC Rogers Collaboration',
  'Equip Courses',
  "Men's Ministry",
  "Women's Ministry",
  'Students/Kids Ministry',
] as const;

export type EventCategoryName = (typeof EVENT_CATEGORY_DISPLAY_NAMES)[number];

export const DEFAULT_EVENT_CATEGORY: EventCategoryName = 'Gospel Community Church';

const CALENDAR_ID_TO_CATEGORY: Readonly<Record<string, EventCategoryName>> = {
  '115060': 'Gospel Community Church',
  '223433': 'FBC Rogers Collaboration',
  '223431': 'Equip Courses',
  '196795': "Men's Ministry",
  '196796': "Women's Ministry",
  '196797': 'Students/Kids Ministry',
};

function normalizeCalendarName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

const CANONICAL_NAME_LOOKUP = new Map<string, EventCategoryName>(
  EVENT_CATEGORY_DISPLAY_NAMES.map((displayName) => [
    normalizeCalendarName(displayName),
    displayName,
  ]),
);

/**
 * Resolve the public event category from Planning Center Calendar id/name.
 * IDs are checked first (stable in production); name matching is a fallback if IDs change.
 */
export function resolveEventCategory(
  calendarId: string | undefined,
  calendarName: string | null,
): EventCategoryName {
  if (calendarId !== undefined && calendarId in CALENDAR_ID_TO_CATEGORY) {
    return CALENDAR_ID_TO_CATEGORY[calendarId];
  }
  if (calendarName) {
    const byName = CANONICAL_NAME_LOOKUP.get(normalizeCalendarName(calendarName));
    if (byName) return byName;
  }
  return DEFAULT_EVENT_CATEGORY;
}