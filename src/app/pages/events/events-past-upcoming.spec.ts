import { describe, expect, it, vi } from 'vitest';

import { isEventPast } from './events-chicago';
import { formatAutoAdvanceNotice } from './events-month-notice';
import type { ChurchEvent } from './events.models';

function stubEvent(startsAt: string, endsAt: string): ChurchEvent {
  return {
    id: '1',
    eventId: '99',
    category: 'Gospel Community Church',
    featured: false,
    day: 'Sun',
    date: '1',
    month: 'Jan',
    dateLabel: 'Sunday, January 1',
    timeRange: '10:00 AM',
    location: null,
    title: 'Test',
    description: '',
    imageUrl: null,
    alt: 'Test',
    startsAt,
    endsAt,
    registrationUrl: null,
    churchCenterUrl: null,
  };
}

describe('past vs upcoming split', () => {
  it('treats ended events as past using endsAt', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-12T12:00:00Z'));
    const past = stubEvent('2027-01-03T16:00:00Z', '2027-01-03T17:45:00Z');
    const upcoming = stubEvent('2027-01-17T16:00:00Z', '2027-01-17T17:45:00Z');
    expect(isEventPast(past.startsAt, past.endsAt, new Date())).toBe(true);
    expect(isEventPast(upcoming.startsAt, upcoming.endsAt, new Date())).toBe(false);
    vi.useRealTimers();
  });
});

describe('formatAutoAdvanceNotice', () => {
  it('matches the approved December → January copy', () => {
    expect(
      formatAutoAdvanceNotice(
        { year: 2026, month: 12 },
        { year: 2027, month: 1 },
      ),
    ).toBe('No events left in December. Showing January 2027.');
  });
});