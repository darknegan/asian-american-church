import { describe, expect, it } from 'vitest';

import { buildPcoUrl } from './pco-client';

describe('buildPcoUrl', () => {
  it('requests EventInstance relationship fields in sparse fieldset', () => {
    const url = new URL(
      buildPcoUrl({ startsAtGte: null, startsAtLte: null }),
    );
    const fields = url.searchParams.get('fields[EventInstance]');
    expect(fields).toBe(
      'starts_at,ends_at,location,name,church_center_url,event,tags',
    );
    expect(fields).not.toMatch(/\bkind\b/);
    expect(fields).not.toContain('description');
    expect(fields).not.toContain('image_url');
  });

  it('includes parent event tags without adding fields[Event]', () => {
    const url = new URL(
      buildPcoUrl({ startsAtGte: '2027-01-01T00:00:00Z', startsAtLte: null }),
    );
    expect(url.searchParams.get('include')).toContain('event.tags');
    expect(url.searchParams.get('include')).toContain('event.calendar');
    expect(url.searchParams.has('fields[Event]')).toBe(false);
    expect(url.searchParams.get('filter')).toBe(
      'future,not_canceled,event_request_approved',
    );
    expect(url.searchParams.get('where[starts_at][gte]')).toBe(
      '2027-01-01T00:00:00Z',
    );
  });
});
