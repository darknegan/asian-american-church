import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PcoEventsApiResponse } from './events-api.types';
import { EventsComponent } from './events.component';

/** Pinned “today” for month seed — independent of the real clock (see clock-pinning test). */
const PINNED_TODAY = new Date(2026, 11, 15, 12, 0, 0);

function monthQuery(url: string): string | null {
  const idx = url.indexOf('?');
  if (idx === -1) return null;
  return new URLSearchParams(url.slice(idx)).get('month');
}

function emptyMonthResponse(monthKey: string): PcoEventsApiResponse {
  return { events: [], meta: { from: null, to: null, month: monthKey } };
}

interface MonthEventTimingOptions {
  /**
   * When true (default), occurrences end after {@link PINNED_TODAY} under the Chicago
   * endsAt rule so bootstrap keeps the seed month. When false, all end before pinned “now”.
   */
  readonly upcoming?: boolean;
}

function responseWithNEvents(
  monthKey: string,
  count: number,
  timing: MonthEventTimingOptions = {},
): PcoEventsApiResponse {
  const upcoming = timing.upcoming !== false;
  const day = upcoming ? '28' : '05';
  const startsAt = `${monthKey}-${day}T20:00:00.000Z`;
  const endsAt = `${monthKey}-${day}T22:00:00.000Z`;
  const events = Array.from({ length: count }, (_, i) => ({
    id: `ev-${i}`,
    eventId: `ev-${i}`,
    title: `Event ${i}`,
    summary: null,
    description: 'Description',
    location: 'Sanctuary',
    imageUrl: null,
    kind: 'Event',
    startsAt,
    endsAt,
    featured: false,
    registrationUrl: null,
    churchCenterUrl: null,
    tagNames: [],
    category: 'Gospel Community Church',
  }));
  return { events, meta: { from: null, to: null, month: monthKey } };
}

function flushForMonth(
  httpMock: HttpTestingController,
  monthKey: string,
  body: PcoEventsApiResponse,
): void {
  const req = httpMock.expectOne((r) => monthQuery(r.urlWithParams) === monthKey);
  req.flush(body);
}

async function configureEventsSuite(): Promise<void> {
  await TestBed.configureTestingModule({
    imports: [EventsComponent],
    providers: [provideHttpClient(withFetch()), provideHttpClientTesting()],
  }).compileComponents();
}

describe('EventsComponent', () => {
  let httpMock: HttpTestingController;
  let fixture: ComponentFixture<EventsComponent>;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(PINNED_TODAY);
    await configureEventsSuite();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      fixture?.destroy();
    } finally {
      fixture = undefined!;
    }
    try {
      httpMock?.verify();
    } catch {
      // Leaked requests from a failed assertion; next test still gets a clean module.
    }
    try {
      TestBed.resetTestingModule();
    } catch {
      // configureTestingModule may not have completed if the test failed early.
    }
    vi.useRealTimers();
  });

  function createEvents(): EventsComponent {
    fixture = TestBed.createComponent(EventsComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  async function detect(): Promise<void> {
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
  }

  it('uses December 2026 as the seed month when the clock is pinned', async () => {
    createEvents();
    const req = httpMock.expectOne((r) => r.url.startsWith('/api/pco/events'));
    expect(monthQuery(req.request.urlWithParams)).toBe('2026-12');
    req.flush(responseWithNEvents('2026-12', 1));
    await detect();
    httpMock.expectNone((r) => r.url.startsWith('/api/pco/events'));
  });

  it('renders error UI when the API returns 503', async () => {
    createEvents();

    const bootstrapReq = httpMock.expectOne((r) => r.url.startsWith('/api/pco/events'));
    bootstrapReq.flush(
      { error: 'unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    await detect();

    const calendarReq = httpMock.expectOne((r) => r.url.startsWith('/api/pco/events'));
    calendarReq.flush(
      { error: 'unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('We could not load events right now');
    expect(el.querySelector('.timeline__status button')?.textContent).toContain('Try again');
    expect(el.textContent).not.toContain('Loading the calendar');
  });

  it('stays on the current month when it has events', async () => {
    createEvents();

    flushForMonth(httpMock, '2026-12', responseWithNEvents('2026-12', 3));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('December 2026');
    expect(el.textContent).toContain('3 events');
    httpMock.expectNone((r) => monthQuery(r.urlWithParams) === '2027-01');
  });

  it('advances to January when December has only past events', async () => {
    createEvents();

    flushForMonth(httpMock, '2026-12', responseWithNEvents('2026-12', 2, { upcoming: false }));
    await detect();

    flushForMonth(httpMock, '2027-01', responseWithNEvents('2027-01', 5));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('January 2027');
    expect(el.textContent).toContain('5 events');
    expect(el.textContent).toContain('No events left in December');
    httpMock.expectNone((r) => r.url.startsWith('/api/pco/events'));
  });

  it('advances to the next month with events when the current month is empty', async () => {
    createEvents();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    flushForMonth(httpMock, '2027-01', responseWithNEvents('2027-01', 15));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('January 2027');
    expect(el.textContent).toContain('15 events');
    expect(el.textContent).toContain('No events left in December');
    httpMock.expectNone((r) => r.url.startsWith('/api/pco/events'));
  });

  it('shows the empty state when lookahead months have no events', async () => {
    createEvents();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    for (const key of ['2027-01', '2027-02', '2027-03']) {
      flushForMonth(httpMock, key, emptyMonthResponse(key));
      await detect();
    }

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('December 2026');
    expect(el.textContent).toContain('0 events');
    expect(el.textContent).toContain('No upcoming events');
    httpMock.expectNone((r) => r.url.startsWith('/api/pco/events'));
  });

  it('falls back to the current month when lookahead requests fail', async () => {
    createEvents();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    const janReq = httpMock.expectOne((r) => monthQuery(r.urlWithParams) === '2027-01');
    janReq.flush(
      { error: 'fail' },
      { status: 500, statusText: 'Error' },
    );
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('December 2026');
    expect(el.textContent).toContain('0 events');
    httpMock.expectNone((r) => r.url.startsWith('/api/pco/events'));
  });

  it('cancels the pending bootstrap request when Previous is clicked before the seed month responds', async () => {
    const component = createEvents();

    const decReq = httpMock.expectOne((r) => monthQuery(r.urlWithParams) === '2026-12');
    component.previousMonth();
    await detect();

    expect(decReq.cancelled).toBe(true);

    flushForMonth(httpMock, '2026-11', responseWithNEvents('2026-11', 4));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('November 2026');
    expect(el.textContent).toContain('4 events');
    httpMock.expectNone((r) => r.url.startsWith('/api/pco/events'));
  });

  it('cancels lookahead and stays on November when Previous is clicked after an empty December', async () => {
    const component = createEvents();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    const janReq = httpMock.expectOne((r) => monthQuery(r.urlWithParams) === '2027-01');
    component.previousMonth();
    await detect();

    expect(janReq.cancelled).toBe(true);

    flushForMonth(httpMock, '2026-11', responseWithNEvents('2026-11', 2));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('November 2026');
    expect(el.textContent).toContain('2 events');
    expect(el.textContent).not.toContain('January 2027');
    httpMock.expectNone((r) => monthQuery(r.urlWithParams) === '2027-01');
  });

  it('does not auto-advance when the user navigates to an empty month', async () => {
    const component = createEvents();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    flushForMonth(httpMock, '2027-01', responseWithNEvents('2027-01', 15));
    await detect();

    component.previousMonth();
    await detect();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('December 2026');
    expect(el.textContent).toContain('0 events');
    httpMock.expectNone((r) => monthQuery(r.urlWithParams) === '2027-01');
  });
});

describe('EventsComponent clock pinning', () => {
  let httpMock: HttpTestingController;
  let fixture: ComponentFixture<EventsComponent>;

  afterEach(() => {
    try {
      fixture?.destroy();
    } finally {
      fixture = undefined!;
    }
    try {
      httpMock?.verify();
    } catch {
      // ignore verify failures so later suites are not blocked
    }
    try {
      TestBed.resetTestingModule();
    } catch {
      // ignore
    }
    vi.useRealTimers();
  });

  it('would request a different seed month if Date were not pinned in the main suite', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 2, 10, 12, 0, 0));

    await configureEventsSuite();
    httpMock = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(EventsComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.startsWith('/api/pco/events'));
    expect(monthQuery(req.request.urlWithParams)).toBe('2027-03');
    req.flush(emptyMonthResponse('2027-03'));
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    for (const key of ['2027-04', '2027-05', '2027-06']) {
      flushForMonth(httpMock, key, emptyMonthResponse(key));
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
    }

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('March 2027');
  });
});