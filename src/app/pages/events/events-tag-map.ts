import type { EventCategory } from './events.models';

/**
 * Maps Planning Center Calendar tag names → site event categories.
 * Update this table when Drake confirms PCO tag naming.
 */
export const PCO_TAG_TO_CATEGORY: Readonly<Record<string, EventCategory>> = {
  'Worship Gatherings': 'Worship',
  Worship: 'Worship',
  'Family Ministry': 'Family',
  Family: 'Family',
  'Outreach & Serve': 'Outreach',
  Outreach: 'Outreach',
  'Formation / Classes': 'Formation',
  Formation: 'Formation',
  'Youth & Students': 'Youth',
  Youth: 'Youth',
};

const DEFAULT_CATEGORY: EventCategory = 'Worship';

export function categoryFromPcoTags(tagNames: readonly string[]): EventCategory {
  for (const tag of tagNames) {
    const direct = PCO_TAG_TO_CATEGORY[tag];
    if (direct) return direct;
    const lower = tag.toLowerCase();
    for (const [key, category] of Object.entries(PCO_TAG_TO_CATEGORY)) {
      if (key.toLowerCase() === lower) return category;
    }
  }
  return DEFAULT_CATEGORY;
}