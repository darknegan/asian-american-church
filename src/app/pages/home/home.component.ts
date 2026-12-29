import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CHURCH_IMAGES } from '../../shared/church-assets';
import { CHURCH_CENTER_GIVING_URL } from '../../shared/church-center.urls';
import { CONTACT_MAILTO } from '../../shared/site.constants';

interface GatherCard {
  readonly title: string;
  readonly body: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [NgOptimizedImage, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  readonly images = CHURCH_IMAGES;
  readonly givingUrl = CHURCH_CENTER_GIVING_URL;
  readonly contactMailto = CONTACT_MAILTO;

  readonly homeHeroAlt =
    'Gospel Community Church members of many ages smiling together in the worship space.';
  readonly missionAlt =
    'Pastor Robert Yang preaching at a lectern in front of a screen titled Worship in Preaching.';
  readonly visionAlt =
    'A small group of adults and students talking around an outdoor table with a Bible and notes.';

  readonly gatherCards: readonly GatherCard[] = [
    { title: 'sunday worship', body: '[Sunday worship — time pending]' },
    { title: 'midweek', body: '[Midweek — pending]' },
    { title: 'events', body: '[Events — pending]' },
  ];
}