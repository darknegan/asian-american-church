export interface PcoEventsApiResponse {
  readonly events: readonly PcoEventDto[];
  readonly meta: {
    readonly from: string | null;
    readonly to: string | null;
    readonly month: string | null;
  };
}

export interface PcoEventDto {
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