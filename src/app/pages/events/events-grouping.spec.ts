import { describe, expect, it } from 'vitest';

import type { ChurchEvent } from './events.models';
import {
  groupOccurrences,
  recurrenceLabel,
  scheduleSummaryLabel,
} from './events-grouping';

function ev(
  partial: Partial<ChurchEvent> & Pick<ChurchEvent, 'id' | 'startsAt' | 'eventId'>,
): ChurchEvent {
  return {
    category: 'Gospel Community Church',
    featured: false,
    day: 'Sun',
    date: '3',
    month: 'Jan',
    dateLabel: 'Sunday, January 3',
    timeRange: '10:00 AM – 11:45 AM',
    location: 'Olive Street',
    title: 'Church Service',
    description: 'Weekly worship',
    imageUrl: null,
    alt: 'Church Service',
    endsAt: partial.endsAt ?? partial.startsAt,
    registrationUrl: null,
    churchCenterUrl: null,
    ...partial,
  };
}

describe('groupOccurrences', () => {
  it('groups weekly Sunday services under one card with Every Sunday recurrence', () => {
    const events = [
      ev({
        id: '1',
        eventId: '23838931',
        startsAt: '2027-01-03T16:00:00Z',
        endsAt: '2027-01-03T17:45:00Z',
        title: 'Church Service',
      }),
      ev({
        id: '2',
        eventId: '23838931',
        startsAt: '2027-01-10T16:00:00Z',
        endsAt: '2027-01-10T17:45:00Z',
        title: 'Church Service',
      }),
    ];
    const groups = groupOccurrences(events);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.recurring).toBe(true);
    expect(groups[0]?.items).toHaveLength(2);
    expect(recurrenceLabel(groups[0]!)).toMatch(/^Every Sunday/);
    expect(recurrenceLabel(groups[0]!)).toMatch(/next Jan 3/);
    expect(scheduleSummaryLabel(groups[0]!)).toBe(
      'Every Sunday · 10:00 AM – 11:45 AM CT',
    );
  });

  it('keeps LIFE Group Fellowship Day variant in the same group with exception titles', () => {
    const desc =
      "**LIFE Group**\n\nLIFE Group is a time for believers to grow together.";
    const events = [
      ev({
        id: 'a',
        eventId: '23838900',
        startsAt: '2027-01-03T17:45:00Z',
        endsAt: '2027-01-03T19:15:00Z',
        title: 'LIFE Group Fellowship Day',
        description: desc,
      }),
      ev({
        id: 'b',
        eventId: '23838900',
        startsAt: '2027-01-10T17:45:00Z',
        endsAt: '2027-01-10T19:15:00Z',
        title: 'LIFE Group',
        description: desc,
      }),
    ];
    const group = groupOccurrences(events)[0];
    expect(group?.recurring).toBe(true);
    expect(group?.title).toBe('LIFE Group');
  });
});