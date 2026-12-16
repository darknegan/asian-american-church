import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AboutFaithBriefComponent } from '../../shared/about-faith-brief/about-faith-brief.component';
import { CONTACT_EMAIL } from '../../shared/site.constants';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink, AboutFaithBriefComponent],
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutComponent {
  readonly contactEmail = CONTACT_EMAIL;
}