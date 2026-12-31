import { NgOptimizedImage, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
  ElementRef,
  effect,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, of } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import {
  CHURCH_CENTER_EVENT_REQUEST_URL,
  isChurchCenterEventRequestConfigured,
} from '../../shared/church-center.urls';

import {
  formatMonthOnly,
  formatMonthYear,
  formatShortChicagoDate,
  isEventPast,
} from './events-chicago';
import { excerptSegments, paragraphsFromDescription, parseBoldSegments } from './events-description';
import { buildIcsCalendarEvent, downloadIcsFile } from './events-ics';
import {
  groupOccurrences,
  recurrenceLabel,
  titleExceptions,
  type GroupedOccurrence,
} from './events-grouping';
import {
  type MonthRef,
  resolveInitialDisplayMonth,
  sameMonthRef,
  shiftMonth,
} from './events-initial-month';
import { formatAutoAdvanceNotice } from './events-month-notice';
import {
  churchCenterLink,
  formatLocationLabel,
  pickFeaturedUpcoming,
  registrationUrl,
} from './events.mapper';
import {
  CategoryFilter,
  ChurchEvent,
  EVENT_CATEGORIES,
  EventCategory,
  FeaturedEvent,
  categoryTagSlug,
} from './events.models';
import { EventsRichTextComponent } from './events-rich-text.component';
import { EventsService, type EventsMonthViewModel } from './events.service';

type FilterId = CategoryFilter['id'];

interface BootstrapPrefetchedMonth {
  readonly month: MonthRef;
  readonly view: EventsMonthViewModel;
}

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [NgOptimizedImage, NgTemplateOutlet, EventsRichTextComponent],
  templateUrl: './events.component.html',
  styleUrl: './events.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsComponent {
  private readonly eventsService = inject(EventsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly eventRequestUrl = CHURCH_CENTER_EVENT_REQUEST_URL;
  readonly eventRequestConfigured = isChurchCenterEventRequestConfigured();

  readonly detailsDialog = viewChild<ElementRef<HTMLDialogElement>>('detailsDialog');

  /** False until initial empty-month lookahead finishes (avoids flashing an empty month). */
  private readonly monthBootstrapComplete = signal(false);
  private readonly userOverrodeBootstrap = signal(false);
  private readonly bootstrapPrefetched = signal<BootstrapPrefetchedMonth | null>(null);
  private readonly bootstrapCancel$ = new Subject<void>();
  private readonly viewMonth = signal(this.currentMonthSeed());
  private readonly autoAdvanceFromMonth = signal<MonthRef | null>(null);
  private readonly brokenImages = signal<ReadonlySet<string>>(new Set());
  private readonly excerptLimit = signal(190);
  readonly detailsGroup = signal<GroupedOccurrence | null>(null);

  constructor() {
    if (typeof window !== 'undefined') {
      const syncLimit = (): void => {
        this.excerptLimit.set(window.innerWidth <= 767 ? 145 : 190);
      };
      syncLimit();
      window.addEventListener('resize', syncLimit);
      this.destroyRef.onDestroy(() => window.removeEventListener('resize', syncLimit));
    }

    const seed = this.viewMonth();
    resolveInitialDisplayMonth(
      (year, month) => this.eventsService.loadMonth(year, month),
      seed,
      undefined,
      () => new Date(),
    )
      .pipe(takeUntil(this.bootstrapCancel$), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resolution) => {
          if (this.userOverrodeBootstrap()) {
            return;
          }
          this.viewMonth.set(resolution.month);
          this.autoAdvanceFromMonth.set(resolution.autoAdvancedFrom);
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

    effect(() => {
      this.viewMonth();
      this.activeFilter();
      this.brokenImages.set(new Set());
    });

    effect(() => {
      const group = this.detailsGroup();
      const el = this.detailsDialog()?.nativeElement;
      if (group && el && !el.open) {
        el.showModal();
      }
    });
  }

  readonly monthLabel = computed(() => formatMonthYear(this.viewMonth()));

  readonly autoAdvanceNotice = computed(() => {
    const from = this.autoAdvanceFromMonth();
    if (!from) {
      return null;
    }
    return formatAutoAdvanceNotice(from, this.viewMonth());
  });

  readonly autoAdvanceNoticeLead = computed(() => {
    const from = this.autoAdvanceFromMonth();
    if (!from) {
      return null;
    }
    return `No events left in ${formatMonthOnly(from)}.`;
  });

  readonly autoAdvanceNoticeRest = computed(() => {
    if (!this.autoAdvanceFromMonth()) {
      return null;
    }
    return `Showing ${formatMonthYear(this.viewMonth())}.`;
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

  readonly monthEvents = computed(() =>
    this.eventsResource.hasValue() ? this.eventsResource.value().events : [],
  );

  readonly activeFilter = signal<FilterId>('all');

  readonly filteredEvents = computed(() => {
    const active = this.activeFilter();
    const events = this.monthEvents();
    if (active === 'all') {
      return events;
    }
    return events.filter((e) => e.category === active);
  });

  private readonly now = (): Date => new Date();

  readonly upcomingEvents = computed(() =>
    this.filteredEvents().filter((e) => !isEventPast(e.startsAt, e.endsAt, this.now())),
  );

  readonly pastEvents = computed(() =>
    this.filteredEvents().filter((e) => isEventPast(e.startsAt, e.endsAt, this.now())),
  );

  readonly upcomingGroups = computed(() => groupOccurrences(this.upcomingEvents()));

  readonly pastGroups = computed(() =>
    [...groupOccurrences(this.pastEvents())].reverse(),
  );

  readonly featuredGroup = computed((): GroupedOccurrence | null => {
    const groups = this.upcomingGroups();
    const featuredEvent = pickFeaturedUpcoming(this.upcomingEvents());
    if (!featuredEvent) {
      return null;
    }
    return groups.find((g) => g.items.some((e) => e.id === featuredEvent.id)) ?? null;
  });

  readonly featured = computed((): FeaturedEvent | null => {
    const group = this.featuredGroup();
    if (!group) {
      return null;
    }
    return { ...group.first, title: group.title };
  });

  readonly regularGatheringGroups = computed(() => {
    const featured = this.featuredGroup();
    const rest = this.upcomingGroups().filter((g) => g !== featured);
    return rest.filter((g) => g.recurring);
  });

  readonly otherUpcomingGroups = computed(() => {
    const featured = this.featuredGroup();
    const rest = this.upcomingGroups().filter((g) => g !== featured);
    return rest.filter((g) => !g.recurring);
  });

  readonly regularSectionTitle = computed(() =>
    this.featuredGroup()?.recurring ? 'More regular gatherings' : 'Regular gatherings',
  );

  readonly pastSectionOpen = computed(
    () => this.upcomingEvents().length === 0 && this.pastEvents().length > 0,
  );

  readonly monthEventCount = computed(() => this.monthEvents().length);

  readonly filters = computed<readonly CategoryFilter[]>(() => {
    const counts = Object.fromEntries(
      EVENT_CATEGORIES.map((id) => [id, 0]),
    ) as Record<EventCategory, number>;
    let total = 0;
    for (const ev of this.monthEvents()) {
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

  readonly prevMonthRef = computed(() => shiftMonth(this.viewMonth(), -1));
  readonly nextMonthRef = computed(() => shiftMonth(this.viewMonth(), 1));

  readonly prevMonthNavLabel = computed(() => formatMonthOnly(this.prevMonthRef()));
  readonly nextMonthNavLabel = computed(() => formatMonthOnly(this.nextMonthRef()));

  setFilter(id: FilterId): void {
    this.activeFilter.set(id);
  }

  previousMonth(): void {
    this.cancelBootstrapForUserNavigation();
    this.viewMonth.update((m) => shiftMonth(m, -1));
    this.autoAdvanceFromMonth.set(null);
    this.activeFilter.set('all');
  }

  nextMonth(): void {
    this.cancelBootstrapForUserNavigation();
    this.viewMonth.update((m) => shiftMonth(m, 1));
    this.autoAdvanceFromMonth.set(null);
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

  registerHref(event: ChurchEvent | FeaturedEvent): string | null {
    return registrationUrl(event);
  }

  churchCenterHref(event: ChurchEvent): string | null {
    return churchCenterLink(event);
  }

  addToCalendar(event: ChurchEvent | FeaturedEvent): void {
    const ics = buildIcsCalendarEvent({
      uid: event.id,
      title: event.title,
      description: event.description,
      location: event.location ?? '',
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

  showImage(group: GroupedOccurrence): boolean {
    const url = group.imageUrl;
    if (!url) {
      return false;
    }
    return !this.brokenImages().has(group.id);
  }

  onImageError(groupId: string): void {
    this.brokenImages.update((set) => {
      const next = new Set(set);
      next.add(groupId);
      return next;
    });
  }

  recurrenceText(group: GroupedOccurrence): string {
    return recurrenceLabel(group);
  }

  locationText(event: ChurchEvent | FeaturedEvent): string {
    return formatLocationLabel(event.location);
  }

  excerptFor(event: ChurchEvent): readonly import('./events-description').DescriptionSegment[] {
    return excerptSegments(event.description, this.excerptLimit());
  }

  descriptionParagraphs(text: string): readonly string[] {
    return paragraphsFromDescription(text);
  }

  parseDescription(text: string): readonly import('./events-description').DescriptionSegment[] {
    return parseBoldSegments(text);
  }

  exceptions(group: GroupedOccurrence): readonly { shortDate: string; title: string }[] {
    return titleExceptions(group);
  }

  openDetails(group: GroupedOccurrence): void {
    this.detailsGroup.set(group);
  }

  closeDetails(): void {
    this.detailsGroup.set(null);
    const el = this.detailsDialog()?.nativeElement;
    if (el?.open) {
      el.close();
    }
  }

  onDialogClosed(): void {
    this.detailsGroup.set(null);
  }

  onDialogClick(event: MouseEvent): void {
    if (event.target === this.detailsDialog()?.nativeElement) {
      this.closeDetails();
    }
  }

  reload(): void {
    this.eventsResource.reload();
  }

  pastMonthLabel(): string {
    return formatMonthOnly(this.viewMonth());
  }

  readonly nowForTemplate = (): Date => new Date();

  eventIsPast(event: ChurchEvent): boolean {
    return isEventPast(event.startsAt, event.endsAt, this.nowForTemplate());
  }

  pastOccurrenceDates(group: GroupedOccurrence): string {
    return group.items
      .map((item) => formatShortChicagoDate(item.startsAt))
      .join(', ');
  }

  private currentMonthSeed(): MonthRef {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
}