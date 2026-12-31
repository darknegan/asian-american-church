import { NgOptimizedImage, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import {
  paragraphsFromDescription,
  parseBoldSegments,
} from './events-description';
import {
  handleFocusTrapKeydown,
  listFocusableElements,
} from './event-details-dialog-focus';
import { buildIcsCalendarEvent, downloadIcsFile } from './events-ics';
import { scheduleSummaryLabel, type GroupedOccurrence } from './events-grouping';
import { isEventPast } from './events-chicago';
import {
  churchCenterLink,
  formatLocationLabel,
  registrationUrl,
} from './events.mapper';
import { categoryTagSlug, type ChurchEvent, type EventCategory } from './events.models';
import { EventsRichTextComponent } from './events-rich-text.component';

@Component({
  selector: 'app-event-details-dialog',
  standalone: true,
  imports: [NgOptimizedImage, NgTemplateOutlet, EventsRichTextComponent],
  templateUrl: './event-details-dialog.component.html',
  styleUrl: './event-details-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetailsDialogComponent {
  private readonly destroyRef = inject(DestroyRef);

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly closeButtonRef = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  private returnFocusTarget: HTMLElement | null = null;
  private bodyOverflowRestore: string | null = null;
  private backdropPointerDown = false;
  private backdropPointerUp = false;

  readonly group = signal<GroupedOccurrence | null>(null);
  readonly brokenImages = signal<ReadonlySet<string>>(new Set());

  readonly scheduleSummary = computed(() => {
    const g = this.group();
    return g ? scheduleSummaryLabel(g) : '';
  });

  readonly upcomingItems = computed(() => {
    const g = this.group();
    if (!g) {
      return [];
    }
    const now = new Date();
    return g.items.filter((item) => !isEventPast(item.startsAt, item.endsAt, now));
  });

  constructor() {
    effect(() => {
      const g = this.group();
      const dialog = this.dialogRef()?.nativeElement;
      if (g && dialog && !dialog.open) {
        dialog.showModal();
        this.lockBodyScroll();
        queueMicrotask(() => {
          this.closeButtonRef()?.nativeElement.focus();
        });
      }
    });

    this.destroyRef.onDestroy(() => {
      this.unlockBodyScroll();
    });
  }

  open(group: GroupedOccurrence, returnFocusTarget: HTMLElement): void {
    this.returnFocusTarget = returnFocusTarget;
    this.group.set(group);
  }

  close(): void {
    this.dialogRef()?.nativeElement.close();
  }

  onDialogClose(): void {
    this.finishClose();
  }

  onDialogPointerDown(event: PointerEvent): void {
    if (this.isMobileViewport()) {
      return;
    }
    this.backdropPointerDown = this.isBackdropPointerPosition(event.clientX, event.clientY);
    this.backdropPointerUp = false;
  }

  onDialogPointerUp(event: PointerEvent): void {
    if (this.backdropPointerDown && !this.isMobileViewport()) {
      this.backdropPointerUp = this.isBackdropPointerPosition(event.clientX, event.clientY);
    }
  }

  onDialogClick(event: MouseEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (
      event.target === dialog &&
      this.backdropPointerDown &&
      this.backdropPointerUp &&
      !this.isMobileViewport()
    ) {
      this.close();
    }
    this.backdropPointerDown = false;
    this.backdropPointerUp = false;
  }

  onDialogKeydown(event: KeyboardEvent): void {
    const panel = this.panelRef()?.nativeElement;
    if (!panel) {
      return;
    }
    const result = handleFocusTrapKeydown(event, panel);
    if (result === 'escape') {
      event.preventDefault();
      this.close();
    }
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

  locationText(event: ChurchEvent): string {
    return formatLocationLabel(event.location);
  }

  registerHref(event: ChurchEvent): string | null {
    return registrationUrl(event);
  }

  churchCenterHref(event: ChurchEvent): string | null {
    return churchCenterLink(event);
  }

  descriptionParagraphs(text: string): readonly string[] {
    return paragraphsFromDescription(text);
  }

  parseDescription(text: string): ReturnType<typeof parseBoldSegments> {
    return parseBoldSegments(text);
  }

  calendarAriaLabel(item: ChurchEvent): string {
    return `Add ${item.dateLabel} to calendar`;
  }

  addToCalendar(event: ChurchEvent): void {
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

  /** Exposed for tests — whether Tab from the last focusable wraps to the first. */
  focusTrapWrapsFromLast(): boolean {
    const panel = this.panelRef()?.nativeElement;
    if (!panel) {
      return false;
    }
    const focusable = listFocusableElements(panel);
    const last = focusable[focusable.length - 1];
    if (!last) {
      return false;
    }
    last.focus();
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true });
    const result = handleFocusTrapKeydown(event, panel);
    return result === 'trap' && document.activeElement === focusable[0];
  }

  private finishClose(): void {
    this.group.set(null);
    this.unlockBodyScroll();
    this.backdropPointerDown = false;
    this.backdropPointerUp = false;
    const target = this.returnFocusTarget;
    this.returnFocusTarget = null;
    queueMicrotask(() => this.restoreFocus(target));
  }

  private restoreFocus(preferred: HTMLElement | null): void {
    if (preferred?.isConnected && typeof preferred.focus === 'function') {
      preferred.focus();
      return;
    }
    const eventsHeading = document.getElementById('events-heading');
    if (eventsHeading instanceof HTMLElement) {
      eventsHeading.tabIndex = -1;
      eventsHeading.focus();
      return;
    }
    const main = document.querySelector('main');
    if (main instanceof HTMLElement) {
      main.tabIndex = -1;
      main.focus();
    }
  }

  private lockBodyScroll(): void {
    if (typeof document === 'undefined' || this.bodyOverflowRestore !== null) {
      return;
    }
    this.bodyOverflowRestore = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  private unlockBodyScroll(): void {
    if (typeof document === 'undefined' || this.bodyOverflowRestore === null) {
      return;
    }
    document.body.style.overflow = this.bodyOverflowRestore;
    this.bodyOverflowRestore = null;
  }

  private isMobileViewport(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.matchMedia('(max-width: 640px)').matches;
  }

  /** True when the pointer is on the dimmed backdrop, outside the panel box. */
  private isBackdropPointerPosition(clientX: number, clientY: number): boolean {
    const panel = this.panelRef()?.nativeElement;
    if (!panel) {
      return false;
    }
    const rect = panel.getBoundingClientRect();
    return (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    );
  }
}