import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CHURCH_IMAGES } from '../../shared/church-assets';

interface LeaderSlot {
  readonly name: string;
  readonly role: string;
  readonly bio: string;
  readonly image: string;
  readonly alt: string;
  readonly objectPosition: string;
  readonly imageFirst: boolean;
}

@Component({
  selector: 'app-leadership',
  standalone: true,
  imports: [NgOptimizedImage, RouterLink],
  templateUrl: './leadership.component.html',
  styleUrl: './leadership.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeadershipComponent {
  readonly leaders: readonly LeaderSlot[] = [
    {
      name: 'Ger',
      role: 'Pastor, Gospel Community Church',
      bio: 'Shepherds our congregation — preaching, pastoral care, and helping people take their next step with Jesus.',
      image: CHURCH_IMAGES.aboutPastorGer,
      alt: 'Pastor Ger',
      objectPosition: '50% 22%',
      imageFirst: false,
    },
    {
      name: 'Robert',
      role: 'Pastor, Gospel Community Church',
      bio: 'Walks alongside families and individuals through teaching, prayer, and discipleship in our hospitable church community.',
      image: CHURCH_IMAGES.aboutPastorRobert,
      alt: 'Pastor Robert',
      objectPosition: '50% 18%',
      imageFirst: true,
    },
    {
      name: 'KFC',
      role: 'Pastor, Gospel Community Church',
      bio: 'Serves with a heart for welcome — formation, outreach rhythms, and connecting newcomers to the table.',
      image: CHURCH_IMAGES.aboutPastorKFC,
      alt: 'Pastor KFC',
      objectPosition: '50% 24%',
      imageFirst: false,
    },
  ];
}