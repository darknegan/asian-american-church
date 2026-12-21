import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AboutFaithBriefComponent } from '../../shared/about-faith-brief/about-faith-brief.component';
import { AboutWeeklyScheduleComponent } from '../../shared/about-weekly-schedule/about-weekly-schedule.component';
import { CONTACT_EMAIL } from '../../shared/site.constants';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink, AboutFaithBriefComponent, AboutWeeklyScheduleComponent],
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutComponent {
  readonly contactEmail = CONTACT_EMAIL;
}