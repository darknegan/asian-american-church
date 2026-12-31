import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { PcoEventsApiResponse } from './events-api.types';
import { EventsComponent } from './events.component';

function monthQuery(url: string): string | null {
  const idx = url.indexOf('?');
  if (idx === -1) return null;
  return new URLSearchParams(url.slice(idx)).get('month');
}

function emptyMonthResponse(monthKey: string): PcoEventsApiResponse {
  return { events: [], meta: { from: null, to: null, month: monthKey } };
}

function responseWithNEvents(monthKey: string, count: number): PcoEventsApiResponse {
  const events = Array.from({ length: count }, (_, i) => ({
    id: `ev-${i}`,
    eventId: `ev-${i}`,
    title: `Event ${i}`,
    summary: null,
    description: 'Description',
    location: 'Sanctuary',
    imageUrl: null,
    kind: 'Event',
    startsAt: `${monthKey}-15T16:00:00.000Z`,
    endsAt: `${monthKey}-15T17:00:00.000Z`,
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

describe('EventsComponent', () => {
  let httpMock: HttpTestingController;
  let fixture: ComponentFixture<EventsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    fixture?.destroy();
    fixture = undefined!;
    httpMock.verify();
    TestBed.resetTestingModule();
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

    flushForMonth(httpMock, '2026-12', responseWithNEvents('2026-12', 3));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('December 2026');
    expect(el.textContent).toContain('3 events this month');
    httpMock.expectNone((r) => monthQuery(r.urlWithParams) === '2027-01');
  });

  it('advances to the next month with events when the current month is empty', async () => {
    createEvents();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    flushForMonth(httpMock, '2027-01', responseWithNEvents('2027-01', 15));
    await detect();

    flushForMonth(httpMock, '2027-01', responseWithNEvents('2027-01', 15));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('January 2027');
    expect(el.textContent).toContain('15 events this month');
  });

  it('shows the empty state when lookahead months have no events', async () => {
    createEvents();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    for (const key of ['2027-01', '2027-02', '2027-03']) {
      flushForMonth(httpMock, key, emptyMonthResponse(key));
      await detect();
    }

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('December 2026');
    expect(el.textContent).toContain('0 events this month');
    expect(el.textContent).toContain('No events in this category this month');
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

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('December 2026');
    expect(el.textContent).toContain('0 events this month');
  });

  it('does not auto-advance when the user navigates to an empty month', async () => {
    const component = createEvents();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    flushForMonth(httpMock, '2027-01', responseWithNEvents('2027-01', 15));
    await detect();

    flushForMonth(httpMock, '2027-01', responseWithNEvents('2027-01', 15));
    await detect();

    component.previousMonth();
    await detect();

    flushForMonth(httpMock, '2026-12', emptyMonthResponse('2026-12'));
    await detect();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('December 2026');
    expect(el.textContent).toContain('0 events this month');
    httpMock.expectNone((r) => monthQuery(r.urlWithParams) === '2027-01');
  });
});