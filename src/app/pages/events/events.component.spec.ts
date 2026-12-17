import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { EventsComponent } from './events.component';

describe('EventsComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [provideHttpClient(withFetch()), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('renders error UI when the API returns 503', async () => {
    const fixture = TestBed.createComponent(EventsComponent);
    fixture.detectChanges();

    const monthKey = new Date().toISOString().slice(0, 7);
    const req = httpMock.expectOne((r) => r.url.startsWith('/api/pco/events'));
    req.flush(
      { error: 'unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );

    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('We could not load events right now');
    expect(el.querySelector('.timeline__status button')?.textContent).toContain('Try again');
    expect(el.textContent).not.toContain('Loading the calendar');
  });
});