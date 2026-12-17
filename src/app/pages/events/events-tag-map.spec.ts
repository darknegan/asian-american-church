import { describe, expect, it } from 'vitest';

import { categoryFromPcoTags } from './events-tag-map';

describe('categoryFromPcoTags', () => {
  it('maps known PCO tag names', () => {
    expect(categoryFromPcoTags(['Family Ministry'])).toBe('Family');
    expect(categoryFromPcoTags(['Youth & Students'])).toBe('Youth');
  });

  it('falls back when tags are unknown', () => {
    expect(categoryFromPcoTags(['New Tag'])).toBe('Worship');
  });
});