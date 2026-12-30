/** Allowlisted fields returned to the browser — never add PII or raw PCO blobs here. */
export interface NormalizedPcoEvent {
  readonly id: string;
  readonly eventId: string;
  readonly title: string;
  readonly summary: string | null;
  readonly description: string | null;
  readonly location: string | null;
  readonly imageUrl: string | null;
  readonly kind: string | null;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly featured: boolean;
  readonly registrationUrl: string | null;
  readonly churchCenterUrl: string | null;
  readonly tagNames: readonly string[];
  readonly category: string;
}

export interface NormalizedEventsPayload {
  readonly events: readonly NormalizedPcoEvent[];
  readonly meta: {
    readonly from: string | null;
    readonly to: string | null;
    readonly month: string | null;
  };
}

export interface PcoJsonApiResource {
  readonly type: string;
  readonly id: string;
  readonly attributes?: Record<string, unknown>;
  readonly relationships?: Record<
    string,
    { data?: { type: string; id: string } | readonly { type: string; id: string }[] | null }
  >;
}

export interface PcoJsonApiDocument {
  readonly data?: PcoJsonApiResource | readonly PcoJsonApiResource[];
  readonly included?: readonly PcoJsonApiResource[];
  readonly errors?: readonly { title?: string; detail?: string; status?: string }[];
}

export type EventsQuery = {
  readonly month: string | null;
  readonly startsAtGte: string | null;
  readonly startsAtLte: string | null;
};