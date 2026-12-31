import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import type { PcoEventsApiResponse } from './events-api.types';
import { mapPcoResponse } from './events.mapper';
import type { ChurchEvent } from './events.models';

export interface EventsMonthViewModel {
  readonly events: readonly ChurchEvent[];
}

@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly http = inject(HttpClient);

  loadMonth(year: number, month: number): Observable<EventsMonthViewModel> {
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    return this.http
      .get<PcoEventsApiResponse>('/api/pco/events', {
        params: { month: monthKey },
      })
      .pipe(map((response) => mapPcoResponse(response, { year, month })));
  }
}