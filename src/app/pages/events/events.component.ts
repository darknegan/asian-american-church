import { NgOptimizedImage } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, of } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import {
  CHURCH_CENTER_EVENT_REQUEST_URL,
  isChurchCenterEventRequestConfigured,
} from '../../shared/church-center.urls';

import { buildIcsCalendarEvent, downloadIcsFile } from './events-ics';
import { rsvpUrl } from './events.mapper';
import {
  CategoryFilter,
  ChurchEvent,
  EVENT_CATEGORIES,
  EventCategory,
  EventGroup,
  FeaturedEvent,
  categoryTagSlug,
} from './events.models';
import {
  type MonthRef,
  resolveInitialDisplayMonth,
  sameMonthRef,
  shiftMonth,
} from './events-initial-month';
import { EventsService, type EventsMonthViewModel } from './events.service';

type FilterId = CategoryFilter['id'];

interface BootstrapPrefetchedMonth {
  readonly month: MonthRef;
  readonly view: EventsMonthViewModel;
}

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
  private readonly destroyRef = inject(DestroyRef);

  readonly eventRequestUrl = CHURCH_CENTER_EVENT_REQUEST_URL;
  readonly eventRequestConfigured = isChurchCenterEventRequestConfigured();

  /** False until initial empty-month lookahead finishes (avoids flashing an empty month). */
  private readonly monthBootstrapComplete = signal(false);
  private readonly userOverrodeBootstrap = signal(false);
  private readonly bootstrapPrefetched = signal<BootstrapPrefetchedMonth | null>(null);
  private readonly bootstrapCancel$ = new Subject<void>();
  private readonly viewMonth = signal(this.currentMonthSeed());

  constructor() {
    const seed = this.viewMonth();
    resolveInitialDisplayMonth(
      (year, month) => this.eventsService.loadMonth(year, month),
      seed,
    )
      .pipe(takeUntil(this.bootstrapCancel$), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resolution) => {
          if (this.userOverrodeBootstrap()) {
            return;
          }
          this.viewMonth.set(resolution.month);
          if (resolution.prefetchedView) {
            this.bootstrapPrefetched.set({
              month: resolution.month,
              view: resolution.prefetchedView,
            });
          } else {
            this.bootstrapPrefetched.set(null);
          }
          this.monthBootstrapComplete.set(true);
        },
        error: () => {
          if (this.userOverrodeBootstrap()) {
            return;
          }
          this.monthBootstrapComplete.set(true);
        },
      });
  }

  readonly monthLabel = computed(() => {
    const { year, month } = this.viewMonth();
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
      new Date(year, month - 1, 1),
    );
  });

  readonly eventsResource = rxResource({
    params: () => (this.monthBootstrapComplete() ? this.viewMonth() : undefined),
    stream: ({ params }) => {
      if (params === undefined) {
        return EMPTY;
      }
      const prefetched = this.bootstrapPrefetched();
      if (prefetched) {
        this.bootstrapPrefetched.set(null);
        if (sameMonthRef(params, prefetched.month)) {
          return of(prefetched.view);
        }
      }
      return this.eventsService.loadMonth(params.year, params.month);
    },
  });

  readonly loadError = computed(() => {
    const err = this.eventsResource.error();
    return err ? 'We could not load events right now. Please try again in a moment.' : null;
  });

  readonly isLoading = computed(() => {
    if (!this.monthBootstrapComplete()) {
      return true;
    }
    return this.eventsResource.isLoading() && !this.eventsResource.error();
  });

  private readonly monthView = computed(() =>
    this.eventsResource.hasValue() ? this.eventsResource.value() : null,
  );

  readonly allEvents = computed(() => this.monthView()?.events ?? []);

  readonly groups = computed<readonly EventGroup[]>(() => this.monthView()?.groups ?? []);

  readonly featured = computed<FeaturedEvent | null>(() => this.monthView()?.featured ?? null);

  readonly monthEventCount = computed(() => this.allEvents().length);

  readonly activeFilter = signal<FilterId>('all');

  readonly filters = computed<readonly CategoryFilter[]>(() => {
    const counts = Object.fromEntries(
      EVENT_CATEGORIES.map((id) => [id, 0]),
    ) as Record<EventCategory, number>;
    let total = 0;
    for (const ev of this.allEvents()) {
      counts[ev.category] += 1;
      total += 1;
    }
    return [
      { id: 'all', label: 'All events', count: total },
      ...EVENT_CATEGORIES.map((id) => ({
        id,
        label: id,
        count: counts[id],
      })),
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
    this.cancelBootstrapForUserNavigation();
    this.viewMonth.update((m) => shiftMonth(m, -1));
    this.activeFilter.set('all');
  }

  nextMonth(): void {
    this.cancelBootstrapForUserNavigation();
    this.viewMonth.update((m) => shiftMonth(m, 1));
    this.activeFilter.set('all');
  }

  private cancelBootstrapForUserNavigation(): void {
    if (this.monthBootstrapComplete()) {
      return;
    }
    this.userOverrodeBootstrap.set(true);
    this.bootstrapCancel$.next();
    this.bootstrapPrefetched.set(null);
    this.monthBootstrapComplete.set(true);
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
    return `tag tag--${categoryTagSlug(category)}`;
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