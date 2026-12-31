import { describe, expect, it } from 'vitest';

import {
  DEFAULT_EVENT_CATEGORY,
  EVENT_CATEGORY_DISPLAY_NAMES,
  resolveEventCategory,
} from './event-category';

describe('resolveEventCategory', () => {
  it('maps all six Planning Center calendar IDs', () => {
    expect(resolveEventCategory('115060', null)).toBe('Gospel Community Church');
    expect(resolveEventCategory('223433', null)).toBe('FBC Rogers Collaboration');
    expect(resolveEventCategory('223431', null)).toBe('Equip Courses');
    expect(resolveEventCategory('196795', null)).toBe("Men's Ministry");
    expect(resolveEventCategory('196796', null)).toBe("Women's Ministry");
    expect(resolveEventCategory('196797', null)).toBe('Students/Kids Ministry');
  });

  it('falls back to calendar name when ID is unknown but name matches (case/whitespace insensitive)', () => {
    expect(resolveEventCategory('999999', '  equip   courses ')).toBe('Equip Courses');
    expect(resolveEventCategory(undefined, 'fbc rogers collaboration')).toBe(
      'FBC Rogers Collaboration',
    );
    expect(resolveEventCategory('alt-id', "  men's   ministry")).toBe("Men's Ministry");
    expect(resolveEventCategory('alt-id', 'students/kids ministry')).toBe(
      'Students/Kids Ministry',
    );
  });

  it('prefers ID over name when both are present', () => {
    expect(resolveEventCategory('223431', 'Gospel Community Church')).toBe('Equip Courses');
  });

  it('maps unknown or missing calendars to Gospel Community Church', () => {
    expect(resolveEventCategory('404404', 'Unknown calendar')).toBe(DEFAULT_EVENT_CATEGORY);
    expect(resolveEventCategory(undefined, null)).toBe(DEFAULT_EVENT_CATEGORY);
    expect(resolveEventCategory('999001', 'Future campus calendar')).toBe(DEFAULT_EVENT_CATEGORY);
  });

  it('exposes exactly six display names in UI order', () => {
    expect(EVENT_CATEGORY_DISPLAY_NAMES).toEqual([
      'Gospel Community Church',
      'FBC Rogers Collaboration',
      'Equip Courses',
      "Men's Ministry",
      "Women's Ministry",
      'Students/Kids Ministry',
    ]);
  });
});