import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CHURCH_IMAGES } from '../../shared/church-assets';
import { CONTACT_EMAIL } from '../../shared/site.constants';
import { BELIEFS, type Belief } from './about-beliefs.data';

interface Pillar {
  readonly title: string;
  readonly body: string;
}

interface Leader {
  readonly name: string;
  readonly role: string;
  readonly tenure: string;
  readonly bio: string;
  readonly image: string;
  readonly alt: string;
}

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [NgOptimizedImage, RouterLink],
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutComponent {
  readonly images = CHURCH_IMAGES;
  readonly contactEmail = CONTACT_EMAIL;

  readonly pillars: readonly Pillar[] = [
    { title: 'Worship', body: 'Gathered around Scripture in spirit and truth — reverent, joyful, and hospitable.' },
    { title: 'Formation', body: 'Disciples who learn Christ together across generations and cultures.' },
    { title: 'Mission', body: 'Sent with the Great Commission — near neighbors and the nations.' },
  ];

  readonly beliefs: readonly Belief[] = BELIEFS;

  // num of the currently expanded accordion panel; null means all closed.
  readonly openBelief = signal<string | null>(BELIEFS[0]?.num ?? null);

  toggleBelief(num: string): void {
    this.openBelief.update((current) => (current === num ? null : num));
  }

  isBeliefOpen(num: string): boolean {
    return this.openBelief() === num;
  }

  readonly leaders: readonly Leader[] = [
    {
      name: 'Ger',
      role: 'Pastor, Gospel Community Church',
      tenure: 'Gospel Community Church',
      bio: 'Shepherds our congregation — preaching, pastoral care, and helping people take their next step with Jesus.',
      image: CHURCH_IMAGES.aboutPastorGer,
      alt: 'Pastor Ger',
    },
    {
      name: 'Robert',
      role: 'Pastor, Gospel Community Church',
      tenure: 'Gospel Community Church',
      bio: 'Walks alongside families and individuals through teaching, prayer, and discipleship in our hospitable church community.',
      image: CHURCH_IMAGES.aboutPastorRobert,
      alt: 'Pastor Robert',
    },
    {
      name: 'KFC',
      role: 'Pastor, Gospel Community Church',
      tenure: 'Gospel Community Church',
      bio: 'Serves with a heart for welcome — formation, outreach rhythms, and connecting newcomers to the table.',
      image: CHURCH_IMAGES.aboutPastorKFC,
      alt: 'Pastor KFC',
    },
  ];
}