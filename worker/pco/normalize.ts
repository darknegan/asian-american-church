import { isInstantInChicagoMonth, parseMonthKey } from './chicago-calendar';
import { resolveEventCategory } from './event-category';
import { plainTextFromMaybeHtml } from './html-to-plain-text';
import type {
  EventsQuery,
  NormalizedEventsPayload,
  NormalizedPcoEvent,
  PcoJsonApiDocument,
  PcoJsonApiResource,
} from './types';

const ALLOWLISTED_RESPONSE_KEYS = new Set([
  'id',
  'eventId',
  'title',
  'summary',
  'description',
  'location',
  'imageUrl',
  'kind',
  'startsAt',
  'endsAt',
  'featured',
  'registrationUrl',
  'churchCenterUrl',
  'tagNames',
  'category',
]);

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asBool(value: unknown): boolean {
  return value === true;
}

function indexIncluded(
  included: readonly PcoJsonApiResource[] | undefined,
): Map<string, PcoJsonApiResource> {
  const map = new Map<string, PcoJsonApiResource>();
  if (!included) return map;
  for (const item of included) {
    map.set(`${item.type}:${item.id}`, item);
  }
  return map;
}

function relatedIds(
  instance: PcoJsonApiResource,
  relName: string,
): readonly { type: string; id: string }[] {
  const rel = instance.relationships?.[relName]?.data;
  if (!rel) return [];
  if (Array.isArray(rel)) {
    return rel.map((item) => ({ type: item.type, id: item.id }));
  }
  if (typeof rel === 'object' && rel !== null && 'type' in rel && 'id' in rel) {
    const link = rel as { type: string; id: string };
    return [{ type: link.type, id: link.id }];
  }
  return [];
}

function isPublicChurchCenterEvent(event: PcoJsonApiResource | undefined): boolean {
  if (!event || event.type !== 'Event') return false;
  const attrs = event.attributes ?? {};
  return asBool(attrs['visible_in_church_center']) && attrs['link_only'] !== true;
}

function resolveTitle(
  instAttrs: Record<string, unknown>,
  eventAttrs: Record<string, unknown>,
): string {
  return (
    asString(instAttrs['name']) ??
    asString(eventAttrs['name']) ??
    asString(eventAttrs['title']) ??
    'Untitled event'
  );
}

function resolveChurchCenterUrl(
  instAttrs: Record<string, unknown>,
  eventAttrs: Record<string, unknown>,
): string | null {
  return asString(instAttrs['church_center_url']) ?? asString(eventAttrs['church_center_url']);
}

function resolveDescription(
  instAttrs: Record<string, unknown>,
  eventAttrs: Record<string, unknown>,
): string | null {
  return asString(eventAttrs['description']) ?? asString(instAttrs['description']);
}

function resolveImageUrl(
  instAttrs: Record<string, unknown>,
  eventAttrs: Record<string, unknown>,
): string | null {
  return asString(eventAttrs['image_url']) ?? asString(instAttrs['image_url']);
}

function resolveKind(
  instAttrs: Record<string, unknown>,
  eventAttrs: Record<string, unknown>,
): string | null {
  return asString(instAttrs['kind']) ?? asString(eventAttrs['kind']);
}

function asPlainTextField(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  return plainTextFromMaybeHtml(value);
}

function collectTagNames(
  instance: PcoJsonApiResource,
  event: PcoJsonApiResource | undefined,
  included: Map<string, PcoJsonApiResource>,
): string[] {
  const seen = new Set<string>();
  const tagNames: string[] = [];

  const addFromResource = (resource: PcoJsonApiResource | undefined): void => {
    if (!resource) return;
    for (const tagRef of relatedIds(resource, 'tags')) {
      const tag = included.get(`${tagRef.type}:${tagRef.id}`);
      const name = asString(tag?.attributes?.['name']);
      if (name && !seen.has(name)) {
        seen.add(name);
        tagNames.push(name);
      }
    }
  };

  addFromResource(instance);
  addFromResource(event);

  return tagNames;
}

export function normalizeEventInstancesDocument(
  doc: PcoJsonApiDocument,
  query: EventsQuery,
): NormalizedEventsPayload {
  const included = indexIncluded(doc.included);
  const rows = Array.isArray(doc.data) ? doc.data : doc.data ? [doc.data] : [];

  const events: NormalizedPcoEvent[] = [];

  for (const instance of rows) {
    if (instance.type !== 'EventInstance') continue;

    const eventRef = relatedIds(instance, 'event')[0];
    const event = eventRef ? included.get(`${eventRef.type}:${eventRef.id}`) : undefined;
    if (!isPublicChurchCenterEvent(event)) continue;

    const instAttrs = instance.attributes ?? {};
    const eventAttrs = event?.attributes ?? {};

    const tagNames = collectTagNames(instance, event, included);

    const calendarRef = event ? relatedIds(event, 'calendar')[0] : undefined;
    const calendar = calendarRef
      ? included.get(`${calendarRef.type}:${calendarRef.id}`)
      : undefined;
    const category = resolveEventCategory(
      calendarRef?.id,
      asString(calendar?.attributes?.['name']),
    );

    const normalized: NormalizedPcoEvent = {
      id: instance.id,
      eventId: eventRef?.id ?? instance.id,
      title: resolveTitle(instAttrs, eventAttrs),
      summary: asPlainTextField(asString(eventAttrs['summary'])),
      description: asPlainTextField(resolveDescription(instAttrs, eventAttrs)),
      location: asString(instAttrs['location']),
      imageUrl: resolveImageUrl(instAttrs, eventAttrs),
      kind: resolveKind(instAttrs, eventAttrs),
      startsAt: asString(instAttrs['starts_at']) ?? '',
      endsAt: asString(instAttrs['ends_at']) ?? '',
      featured: asBool(eventAttrs['featured']),
      registrationUrl: asString(eventAttrs['registration_url']),
      churchCenterUrl: resolveChurchCenterUrl(instAttrs, eventAttrs),
      tagNames,
      category,
    };

    if (!normalized.startsAt) continue;
    events.push(normalized);
  }

  events.sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const rangeFiltered = filterByQueryRange(events, query);

  return {
    events: rangeFiltered.map(stripToAllowlist),
    meta: {
      from: query.startsAtGte,
      to: query.startsAtLte,
      month: query.month,
    },
  };
}

function stripToAllowlist(event: NormalizedPcoEvent): NormalizedPcoEvent {
  const raw = event as unknown as Record<string, unknown>;
  for (const key of Object.keys(raw)) {
    if (!ALLOWLISTED_RESPONSE_KEYS.has(key)) {
      delete raw[key];
    }
  }
  return event;
}

/** Runtime guard: only allowlisted top-level keys (no content-regex — public copy may mention “email”, etc.). */
export function assertAllowlistedKeys(payload: NormalizedEventsPayload): void {
  for (const ev of payload.events) {
    for (const key of Object.keys(ev as unknown as Record<string, unknown>)) {
      if (!ALLOWLISTED_RESPONSE_KEYS.has(key)) {
        throw new Error(`Disallowed field in response: ${key}`);
      }
    }
  }
}

/** Test-only: fixture-derived payloads must not contain raw PCO PII field values. */
export function assertFixturePayloadHasNoRawPii(payload: NormalizedEventsPayload): void {
  assertAllowlistedKeys(payload);
  const serialized = JSON.stringify(payload);
  expectNoRawPiiInSerialized(serialized);
}

export function expectNoRawPiiInSerialized(serialized: string): void {
  if (/owner-secret|private@example\.com|555-0100|owner_notes|contact_phone/i.test(serialized)) {
    throw new Error('Raw PCO PII field values leaked into normalized payload');
  }
}

export function filterByQueryRange(
  events: readonly NormalizedPcoEvent[],
  query: EventsQuery,
): NormalizedPcoEvent[] {
  if (query.month) {
    const parsed = parseMonthKey(query.month);
    if (parsed) {
      return events.filter((ev) =>
        isInstantInChicagoMonth(ev.startsAt, parsed.year, parsed.month),
      );
    }
  }

  const from = query.startsAtGte;
  const to = query.startsAtLte;
  if (!from && !to) return [...events];

  return events.filter((ev) => {
    if (from && ev.startsAt < from) return false;
    if (to && ev.startsAt > to) return false;
    return true;
  });
}
