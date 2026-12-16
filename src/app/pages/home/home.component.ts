import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CHURCH_CENTER_GIVING_URL } from '../../shared/church-center.urls';
import { CONTACT_MAILTO } from '../../shared/site.constants';

interface GatherCard {
  readonly title: string;
  readonly body: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  readonly givingUrl = CHURCH_CENTER_GIVING_URL;
  readonly contactMailto = CONTACT_MAILTO;

  readonly gatherCards: readonly GatherCard[] = [
    { title: 'sunday worship', body: '[Sunday worship — time pending]' },
    { title: 'midweek', body: '[Midweek — pending]' },
    { title: 'events', body: '[Events — pending]' },
  ];
}