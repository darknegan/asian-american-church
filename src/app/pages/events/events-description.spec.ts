import { describe, expect, it } from 'vitest';

import {
  excerptSegments,
  parseBoldSegments,
  paragraphsFromDescription,
} from './events-description';

describe('parseBoldSegments', () => {
  it('renders paired **bold** as bold segments', () => {
    const segments = parseBoldSegments('Hello **world** there');
    expect(segments).toEqual([
      { kind: 'text', value: 'Hello ' },
      { kind: 'bold', value: 'world' },
      { kind: 'text', value: ' there' },
    ]);
  });

  it('leaves unbalanced ** as literal text', () => {
    const segments = parseBoldSegments('**only one');
    expect(segments).toEqual([{ kind: 'text', value: '**only one' }]);
  });

  it('does not treat angle brackets as HTML — they stay text', () => {
    const segments = parseBoldSegments('<script>alert(1)</script>');
    expect(segments).toEqual([{ kind: 'text', value: '<script>alert(1)</script>' }]);
  });
});

describe('excerptSegments', () => {
  it('skips a bold-only opening paragraph when more paragraphs follow', () => {
    const text = '**Heading**\n\nBody copy here for the card.';
    expect(paragraphsFromDescription(text).length).toBe(2);
    const segments = excerptSegments(text, 200);
    expect(segments.some((s) => s.value.includes('Body'))).toBe(true);
    expect(segments.some((s) => s.value === 'Heading')).toBe(false);
  });
});