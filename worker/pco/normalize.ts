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
  if (Array.isArray(rel)) return rel;
  return [rel];
}

function isPublicChurchCenterEvent(event: PcoJsonApiResource | undefined): boolean {
  if (!event || event.type !== 'Event') return false;
  const attrs = event.attributes ?? {};
  return asBool(attrs['visible_in_church_center']) && attrs['link_only'] !== true;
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

    const tagNames: string[] = [];
    for (const tagRef of relatedIds(instance, 'tags')) {
      const tag = included.get(`${tagRef.type}:${tagRef.id}`);
      const name = asString(tag?.attributes?.['name']);
      if (name) tagNames.push(name);
    }

    const normalized: NormalizedPcoEvent = {
      id: instance.id,
      eventId: eventRef?.id ?? instance.id,
      title: asString(eventAttrs['title']) ?? 'Untitled event',
      summary: asString(eventAttrs['summary']),
      description: asString(instAttrs['description']),
      location: asString(instAttrs['location']),
      imageUrl: asString(instAttrs['image_url']),
      kind: asString(instAttrs['kind']),
      startsAt: asString(instAttrs['starts_at']) ?? '',
      endsAt: asString(instAttrs['ends_at']) ?? '',
      featured: asBool(eventAttrs['featured']),
      registrationUrl: asString(eventAttrs['registration_url']),
      churchCenterUrl: asString(eventAttrs['church_center_url']),
      tagNames,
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

/** Ensures serialized JSON contains only allowlisted keys (used in tests). */
export function assertAllowlistedPayload(payload: NormalizedEventsPayload): void {
  for (const ev of payload.events) {
    for (const key of Object.keys(ev as unknown as Record<string, unknown>)) {
      if (!ALLOWLISTED_RESPONSE_KEYS.has(key)) {
        throw new Error(`Disallowed field in response: ${key}`);
      }
    }
    const serialized = JSON.stringify(ev);
    if (
      /owner|email|phone|owner_notes|contact_phone/i.test(serialized)
    ) {
      throw new Error('PII-like content leaked into normalized event');
    }
  }
}

export function filterByQueryRange(
  events: readonly NormalizedPcoEvent[],
  query: EventsQuery,
): NormalizedPcoEvent[] {
  let from = query.startsAtGte;
  let to = query.startsAtLte;

  if (query.month && /^\d{4}-\d{2}$/.test(query.month)) {
    const [y, m] = query.month.split('-').map(Number);
    from = new Date(Date.UTC(y, m - 1, 1)).toISOString();
    to = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999)).toISOString();
  }

  if (!from && !to) return [...events];

  return events.filter((ev) => {
    if (from && ev.startsAt < from) return false;
    if (to && ev.startsAt > to) return false;
    return true;
  });
}

export function parseEventsQuery(url: URL): EventsQuery {
  return {
    month: url.searchParams.get('month'),
    startsAtGte: url.searchParams.get('starts_at_gte') ?? url.searchParams.get('where[starts_at][gte]'),
    startsAtLte: url.searchParams.get('starts_at_lte') ?? url.searchParams.get('where[starts_at][lte]'),
  };
}