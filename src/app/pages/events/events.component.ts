import { NgOptimizedImage } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import {
  CHURCH_CENTER_EVENT_REQUEST_URL,
  isChurchCenterEventRequestConfigured,
} from '../../shared/church-center.urls';

import { buildIcsCalendarEvent, downloadIcsFile } from './events-ics';
import { rsvpUrl } from './events.mapper';
import {
  CategoryFilter,
  ChurchEvent,
  EventCategory,
  EventGroup,
  FeaturedEvent,
} from './events.models';
import { EventsService } from './events.service';

type FilterId = CategoryFilter['id'];

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [NgOptimizedImage],
  templateUrl: './events.component.html',
  styleUrl: './events.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsComponent {
  private readonly eventsService = inject(EventsService);

  readonly eventRequestUrl = CHURCH_CENTER_EVENT_REQUEST_URL;
  readonly eventRequestConfigured = isChurchCenterEventRequestConfigured();

  private readonly viewMonth = signal(this.currentMonthSeed());

  readonly monthLabel = computed(() => {
    const { year, month } = this.viewMonth();
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
      new Date(year, month - 1, 1),
    );
  });

  readonly eventsResource = rxResource({
    params: () => this.viewMonth(),
    stream: ({ params }) => this.eventsService.loadMonth(params.year, params.month),
  });

  readonly loadError = computed(() => {
    const err = this.eventsResource.error();
    return err ? 'We could not load events right now. Please try again in a moment.' : null;
  });

  readonly isLoading = computed(
    () => this.eventsResource.isLoading() && !this.eventsResource.error(),
  );

  private readonly monthView = computed(() =>
    this.eventsResource.hasValue() ? this.eventsResource.value() : null,
  );

  readonly allEvents = computed(() => this.monthView()?.events ?? []);

  readonly groups = computed<readonly EventGroup[]>(() => this.monthView()?.groups ?? []);

  readonly featured = computed<FeaturedEvent | null>(() => this.monthView()?.featured ?? null);

  readonly monthEventCount = computed(() => this.allEvents().length);

  readonly activeFilter = signal<FilterId>('all');

  readonly filters = computed<readonly CategoryFilter[]>(() => {
    const counts: Record<EventCategory, number> = {
      Worship: 0,
      Family: 0,
      Outreach: 0,
      Formation: 0,
      Youth: 0,
    };
    let total = 0;
    for (const ev of this.allEvents()) {
      counts[ev.category] += 1;
      total += 1;
    }
    return [
      { id: 'all', label: 'All events', count: total },
      { id: 'Worship', label: 'Worship', count: counts.Worship },
      { id: 'Family', label: 'Family', count: counts.Family },
      { id: 'Outreach', label: 'Outreach', count: counts.Outreach },
      { id: 'Formation', label: 'Formation', count: counts.Formation },
      { id: 'Youth', label: 'Youth', count: counts.Youth },
    ] as const;
  });

  readonly visibleGroups = computed<readonly EventGroup[]>(() => {
    const active = this.activeFilter();
    const source = this.groups();
    if (active === 'all') return source;
    return source
      .map((g) => ({ ...g, events: g.events.filter((e) => e.category === active) }))
      .filter((g) => g.events.length > 0);
  });

  setFilter(id: FilterId): void {
    this.activeFilter.set(id);
  }

  previousMonth(): void {
    this.viewMonth.update((m) => shiftMonth(m, -1));
    this.activeFilter.set('all');
  }

  nextMonth(): void {
    this.viewMonth.update((m) => shiftMonth(m, 1));
    this.activeFilter.set('all');
  }

  rsvpHref(event: ChurchEvent | FeaturedEvent): string | null {
    return rsvpUrl(event);
  }

  addToCalendar(event: ChurchEvent | FeaturedEvent): void {
    const ics = buildIcsCalendarEvent({
      uid: event.id,
      title: event.title,
      description: event.description,
      location: event.location,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
    });
    const safeName = event.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    downloadIcsFile(`${safeName || 'event'}.ics`, ics);
  }

  categoryTagClass(category: EventCategory): string {
    return `tag tag--${category.toLowerCase()}`;
  }

  isRemoteImage(src: string): boolean {
    return src.startsWith('http://') || src.startsWith('https://');
  }

  reload(): void {
    this.eventsResource.reload();
  }

  private currentMonthSeed(): { year: number; month: number } {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
}

function shiftMonth(
  current: { year: number; month: number },
  delta: number,
): { year: number; month: number } {
  const d = new Date(current.year, current.month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}