import { describe, expect, it } from 'vitest';

import {
  chicagoMidnightInstant,
  chicagoMonthRangeIso,
  chicagoYmdFromIso,
  isInstantInChicagoMonth,
} from './chicago-calendar';
import { filterByQueryRange } from './normalize';
import { resolvePcoRange } from './query';
import type { NormalizedPcoEvent } from './types';

describe('America/Chicago month boundaries', () => {
  it('resolves Chicago midnight at 00:00 local', () => {
    const march1 = chicagoMidnightInstant(2026, 3, 1);
    const hms = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    }).format(march1);
    expect(hms).toBe('00:00:00');
    expect(chicagoYmdFromIso(march1.toISOString())).toEqual({ year: 2026, month: 3, day: 1 });
  });

  it('chicagoMonthRangeIso uses true Chicago month edges (CST/CDT)', () => {
    expect(chicagoMonthRangeIso(2026, 1)).toEqual({
      startsAtGte: '2026-01-01T06:00:00.000Z',
      startsAtLte: '2026-02-01T05:59:59.999Z',
    });
    expect(chicagoMonthRangeIso(2026, 7)).toEqual({
      startsAtGte: '2026-07-01T05:00:00.000Z',
      startsAtLte: '2026-08-01T04:59:59.999Z',
    });
    expect(chicagoMonthRangeIso(2026, 3)).toEqual({
      startsAtGte: '2026-03-01T06:00:00.000Z',
      startsAtLte: '2026-04-01T04:59:59.999Z',
    });
    expect(chicagoMonthRangeIso(2026, 11)).toEqual({
      startsAtGte: '2026-11-01T05:00:00.000Z',
      startsAtLte: '2026-12-01T05:59:59.999Z',
    });
    expect(chicagoMonthRangeIso(2026, 12)).toEqual({
      startsAtGte: '2026-12-01T06:00:00.000Z',
      startsAtLte: '2027-01-01T05:59:59.999Z',
    });
  });

  it('resolvePcoRange forwards the same Chicago month window to PCO', () => {
    expect(resolvePcoRange({ month: '2026-03', startsAtGte: null, startsAtLte: null })).toEqual(
      chicagoMonthRangeIso(2026, 3),
    );
  });

  it('includes Sunday morning worship on the 1st via PCO gte window', () => {
    const sundayMorning = '2026-03-01T12:00:00.000Z'; // 6:00 AM CST
    const range = chicagoMonthRangeIso(2026, 3);
    expect(sundayMorning >= range.startsAtGte).toBe(true);
    expect(sundayMorning <= range.startsAtLte).toBe(true);
  });

  it('keeps late May 31 evening (CDT) in May, not June UTC', () => {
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
      category: 'Gospel Community Church',
    };
    const may = filterByQueryRange([event], {
      month: '2025-05',
      startsAtGte: null,
      startsAtLte: null,
    });
    expect(may.map((e) => e.id)).toEqual(['late']);
  });

  it('month window spans at most ~31 days of UTC range', () => {
    const { startsAtGte, startsAtLte } = chicagoMonthRangeIso(2026, 3);
    const spanDays =
      (Date.parse(startsAtLte) - Date.parse(startsAtGte)) / 86_400_000;
    expect(spanDays).toBeLessThan(32);
    expect(spanDays).toBeGreaterThan(30);
  });
});