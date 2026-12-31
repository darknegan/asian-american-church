import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChurchEvent } from './events.models';
import { groupOccurrences } from './events-grouping';
import { EventDetailsDialogComponent } from './event-details-dialog.component';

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
    location: 'Olive Street - 626 W. Olive Street, Rogers, AR 72756',
    title: 'Church Service',
    description: '**Sunday Worship Service**\n\nWeekly worship.',
    imageUrl: 'https://example.com/image.jpg',
    alt: 'Church Service',
    endsAt: partial.endsAt ?? partial.startsAt,
    registrationUrl: null,
    churchCenterUrl: 'https://gcc.churchcenter.com/registrations/events/1',
    ...partial,
  };
}

function mockVisibleRects(root: HTMLElement): void {
  for (const el of root.querySelectorAll<HTMLElement>('a[href], button')) {
    const style = el.style.display;
    if (style === 'none') {
      continue;
    }
    const list = [{ width: 10, height: 10, top: 0, left: 0 }] as unknown as DOMRectList;
    el.getClientRects = () => list;
  }
}

function makeRecurringGroup(): ReturnType<typeof groupOccurrences>[number] {
  const events = [
    ev({
      id: '1',
      eventId: '23838931',
      startsAt: '2027-01-03T16:00:00.000Z',
      endsAt: '2027-01-03T17:45:00.000Z',
    }),
    ev({
      id: '2',
      eventId: '23838931',
      startsAt: '2027-01-10T16:00:00.000Z',
      endsAt: '2027-01-10T17:45:00.000Z',
      dateLabel: 'Sunday, January 10',
    }),
  ];
  return groupOccurrences(events)[0]!;
}

describe('EventDetailsDialogComponent', () => {
  let fixture: ComponentFixture<EventDetailsDialogComponent>;
  let component: EventDetailsDialogComponent;
  let trigger: HTMLButtonElement;

  beforeEach(async () => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
        this.open = true;
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      };
    }

    await TestBed.configureTestingModule({
      imports: [EventDetailsDialogComponent],
    }).compileComponents();

    trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'Details';
    document.body.appendChild(trigger);

    fixture = TestBed.createComponent(EventDetailsDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    trigger.remove();
    fixture?.destroy();
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  function openDialog(): void {
    component.open(makeRecurringGroup(), trigger);
    fixture.detectChanges();
    mockVisibleRects(fixture.nativeElement as HTMLElement);
  }

  it('renders title, schedule summary, and Church Center when opened', () => {
    openDialog();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Church Service');
    expect(el.textContent).toContain('Every Sunday');
    expect(el.textContent).toContain('10:00 AM – 11:45 AM CT');
    expect(el.textContent).toContain('Olive Street');
    const cc = el.querySelector('a.gcc-btn--navy');
    expect(cc?.textContent).toContain('View in Church Center');
    expect(cc?.getAttribute('href')).toMatch(/^https:\/\//);
  });

  it('shows Register only when registrationUrl is present', () => {
    openDialog();
    let el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Register');

    const group = groupOccurrences([
      ev({
        id: '1',
        eventId: '99',
        startsAt: '2027-01-03T16:00:00.000Z',
        endsAt: '2027-01-03T17:45:00.000Z',
        registrationUrl: 'https://example.com/register',
      }),
    ])[0]!;
    component.open(group, trigger);
    fixture.detectChanges();

    el = fixture.nativeElement as HTMLElement;
    const register = el.querySelector('a[href="https://example.com/register"]');
    expect(register?.textContent).toContain('Register');
  });

  it('lists upcoming dates with per-row calendar buttons and accessible labels', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15, 12, 0, 0));
    openDialog();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Upcoming dates');
    const rowButtons = el.querySelectorAll('.event-details-dialog__date-cal');
    expect(rowButtons.length).toBeGreaterThanOrEqual(2);
    expect(rowButtons[0]?.getAttribute('aria-label')).toBe('Add Sunday, January 3 to calendar');
    for (const row of el.querySelectorAll('.event-details-dialog__date-row')) {
      expect(row.textContent).not.toContain('626 W. Olive');
    }
  });

  it('focuses events heading when the trigger is disconnected on close', async () => {
    const heading = document.createElement('h1');
    heading.id = 'events-heading';
    document.body.appendChild(heading);
    openDialog();
    trigger.remove();
    component.close();
    fixture.detectChanges();
    await Promise.resolve();
    expect(document.activeElement).toBe(heading);
    heading.remove();
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    openDialog();
    const dialog = elDialog(fixture);
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    await Promise.resolve();
    expect(fixture.nativeElement.textContent).not.toContain('Upcoming dates');
    expect(document.activeElement).toBe(trigger);
  });

  it('traps focus by wrapping from last to first', () => {
    openDialog();
    expect(component.focusTrapWrapsFromLast()).toBe(true);
  });

  it('uses repeat icon for recurring schedule and calendar icon for one-off', () => {
    openDialog();
    let el = fixture.nativeElement as HTMLElement;
    expect(
      el.querySelector('.event-details-dialog__meta--schedule')?.getAttribute('data-schedule-icon'),
    ).toBe('recurring');

    const oneOff = groupOccurrences([
      ev({
        id: '1',
        eventId: 'trip',
        startsAt: '2027-01-31T20:00:00.000Z',
        endsAt: '2027-01-31T21:30:00.000Z',
        title: 'Mission Trip Interest Meeting',
        dateLabel: 'Sunday, January 31',
        timeRange: '2:00 PM – 3:30 PM',
      }),
    ])[0]!;
    component.open(oneOff, trigger);
    fixture.detectChanges();

    el = fixture.nativeElement as HTMLElement;
    const scheduleMeta = el.querySelector('.event-details-dialog__meta--schedule');
    expect(scheduleMeta?.getAttribute('data-schedule-icon')).toBe('single');
    expect(scheduleMeta?.querySelector('rect')).not.toBeNull();
    expect(scheduleMeta?.textContent).toContain('Sunday, January 31');
    expect(scheduleMeta?.textContent).not.toContain('Every');
  });
});

function elDialog(fixture: ComponentFixture<EventDetailsDialogComponent>): HTMLDialogElement {
  return fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
}

function mockDesktopViewport(): void {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

function mockPanelLayout(fixture: ComponentFixture<EventDetailsDialogComponent>): void {
  const panel = fixture.nativeElement.querySelector(
    '.event-details-dialog__panel',
  ) as HTMLElement;
  panel.getBoundingClientRect = () =>
    ({
      left: 100,
      right: 500,
      top: 50,
      bottom: 450,
      x: 100,
      y: 50,
      width: 400,
      height: 400,
      toJSON: () => ({}),
    }) as DOMRect;
}

function dispatchBackdropGesture(
  dialog: HTMLDialogElement,
  down: { x: number; y: number },
  up: { x: number; y: number },
): void {
  dialog.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      clientX: down.x,
      clientY: down.y,
    }),
  );
  dialog.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      clientX: up.x,
      clientY: up.y,
    }),
  );
  dialog.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, clientX: up.x, clientY: up.y }),
  );
}

describe('EventDetailsDialogComponent backdrop close', () => {
  let fixture: ComponentFixture<EventDetailsDialogComponent>;
  let component: EventDetailsDialogComponent;
  let trigger: HTMLButtonElement;

  beforeEach(async () => {
    mockDesktopViewport();
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
        this.open = true;
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      };
    }

    await TestBed.configureTestingModule({
      imports: [EventDetailsDialogComponent],
    }).compileComponents();

    trigger = document.createElement('button');
    document.body.appendChild(trigger);
    fixture = TestBed.createComponent(EventDetailsDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    trigger.remove();
    fixture?.destroy();
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  function open(): void {
    component.open(makeRecurringGroup(), trigger);
    fixture.detectChanges();
    mockVisibleRects(fixture.nativeElement as HTMLElement);
    mockPanelLayout(fixture);
  }

  const backdrop = { x: 20, y: 20 };
  const panelPoint = { x: 300, y: 200 };

  it('closes when pointerdown and pointerup are both on the backdrop', () => {
    open();
    const dialog = elDialog(fixture);
    dispatchBackdropGesture(dialog, backdrop, backdrop);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Upcoming dates');
  });

  it('does not close on panel-to-backdrop drag', () => {
    open();
    const dialog = elDialog(fixture);
    dispatchBackdropGesture(dialog, panelPoint, backdrop);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Upcoming dates');
  });

  it('does not close on backdrop-to-panel drag', () => {
    open();
    const dialog = elDialog(fixture);
    dispatchBackdropGesture(dialog, backdrop, panelPoint);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Upcoming dates');
  });
});