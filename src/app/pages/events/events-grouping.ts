import {
  chicagoLocalParts,
  formatChicagoTime,
  formatShortChicagoDate,
} from './events-chicago';
import type { ChurchEvent } from './events.models';

export interface GroupedOccurrence {
  readonly id: string;
  readonly title: string;
  readonly recurring: boolean;
  readonly items: readonly ChurchEvent[];
  readonly first: ChurchEvent;
  readonly imageUrl: string | null;
}

function norm(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function compatibleTitles(a: string, b: string): boolean {
  const x = norm(a);
  const y = norm(b);
  return x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `);
}

function groupingKey(event: ChurchEvent): string {
  const local = chicagoLocalParts(event.startsAt);
  const endLocal = event.endsAt ? chicagoLocalParts(event.endsAt) : null;
  const eventKey = event.eventId || norm(event.title);
  return JSON.stringify([
    eventKey,
    event.category,
    norm(event.location),
    local.weekday,
    `${local.hour}:${local.minute}`,
    endLocal ? `${endLocal.hour}:${endLocal.minute}` : null,
    norm(event.description),
  ]);
}

function mostFrequentTitle(items: readonly ChurchEvent[]): string {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.title, (counts.get(item.title) ?? 0) + 1);
  }
  return (
    [...counts.entries()].sort((a, b) => {
      if (b[1] !== a[1]) {
        return b[1] - a[1];
      }
      return a[0].length - b[0].length;
    })[0]?.[0] ??
    items[0]?.title ??
    ''
  );
}

/**
 * Groups consecutive weekly occurrences that share the same recurrence signature.
 */
export function groupOccurrences(events: readonly ChurchEvent[]): readonly GroupedOccurrence[] {
  const sorted = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const groups: { key: string; items: ChurchEvent[] }[] = [];

  for (const event of sorted) {
    const key = groupingKey(event);
    const local = chicagoLocalParts(event.startsAt);
    const existing = groups.find((g) => {
      if (g.key !== key) {
        return false;
      }
      const prev = g.items[g.items.length - 1];
      const prevLocal = chicagoLocalParts(prev.startsAt);
      const dayDelta =
        (Date.parse(local.date) - Date.parse(prevLocal.date)) / 86_400_000;
      return (
        dayDelta === 7 &&
        g.items.every((x) => compatibleTitles(x.title, event.title))
      );
    });
    if (existing) {
      existing.items.push(event);
    } else {
      groups.push({ key, items: [event] });
    }
  }

  return groups.map((g) => {
    const first = g.items[0];
    const title = mostFrequentTitle(g.items);
    const imageUrl = g.items.find((e) => e.imageUrl)?.imageUrl ?? null;
    return {
      id: first.id,
      title,
      recurring: g.items.length > 1,
      items: g.items,
      first: first,
      imageUrl,
    };
  });
}

export function recurrenceLabel(group: GroupedOccurrence): string {
  if (!group.recurring) {
    return group.first.dateLabel;
  }
  const local = chicagoLocalParts(group.first.startsAt);
  return `Every ${local.weekday} · ${formatChicagoTime(group.first.startsAt)} · next ${formatShortChicagoDate(group.first.startsAt)}`;
}

/** Schedule line for the event details dialog (time range includes CT suffix). */
export function scheduleSummaryLabel(group: GroupedOccurrence): string {
  const time = `${group.first.timeRange} CT`;
  if (!group.recurring) {
    return `${group.first.dateLabel} · ${time}`;
  }
  const local = chicagoLocalParts(group.first.startsAt);
  return `Every ${local.weekday} · ${time}`;
}

export interface TitleException {
  readonly shortDate: string;
  readonly title: string;
}

export function titleExceptions(group: GroupedOccurrence): readonly TitleException[] {
  if (!group.recurring) {
    return [];
  }
  const base = norm(group.title);
  return group.items
    .filter((e) => norm(e.title) !== base)
    .map((e) => ({
      shortDate: formatShortChicagoDate(e.startsAt),
      title: e.title,
    }));
}