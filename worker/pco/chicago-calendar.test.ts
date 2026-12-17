import { describe, expect, it } from 'vitest';

import { chicagoYmdFromIso, isInstantInChicagoMonth } from './chicago-calendar';
import { filterByQueryRange } from './normalize';
import type { NormalizedPcoEvent } from './types';

describe('America/Chicago month boundaries', () => {
  it('keeps late May 31 evening (CDT) in May, not June UTC', () => {
    // May 31, 2025 7:30 PM CDT → 2025-06-01T00:30:00.000Z
    const iso = '2025-06-01T00:30:00.000Z';
    const ymd = chicagoYmdFromIso(iso);
    expect(ymd.month).toBe(5);
    expect(ymd.day).toBe(31);
    expect(isInstantInChicagoMonth(iso, 2025, 5)).toBe(true);
    expect(isInstantInChicagoMonth(iso, 2025, 6)).toBe(false);
  });

  it('filterByQueryRange includes Chicago last-day evening in month query', () => {
    const event: NormalizedPcoEvent = {
      id: 'late',
      eventId: 'late',
      title: 'Late May service',
      summary: null,
      description: null,
      location: null,
      imageUrl: null,
      kind: null,
      startsAt: '2025-06-01T00:30:00.000Z',
      endsAt: '2025-06-01T01:30:00.000Z',
      featured: false,
      registrationUrl: null,
      churchCenterUrl: null,
      tagNames: [],
    };
    const may = filterByQueryRange([event], {
      month: '2025-05',
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(may.map((e) => e.id)).toEqual(['late']);
  });
});