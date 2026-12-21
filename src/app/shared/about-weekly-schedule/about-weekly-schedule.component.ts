import { ChangeDetectionStrategy, Component } from '@angular/core';

interface ScheduleCard {
  readonly dayLabel: string;
  readonly title: string;
  readonly time: string;
  readonly note?: string;
}

@Component({
  selector: 'app-about-weekly-schedule',
  standalone: true,
  templateUrl: './about-weekly-schedule.component.html',
  styleUrl: './about-weekly-schedule.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutWeeklyScheduleComponent {
  readonly cards: readonly ScheduleCard[] = [
    {
      dayLabel: 'SUNDAYS',
      title: 'Sunday Service',
      time: '10:00 AM – 11:30 AM',
    },
    {
      dayLabel: 'SUNDAYS',
      title: 'LIFE Group',
      time: '11:45 AM – 1:15 PM',
    },
    {
      dayLabel: 'TUESDAYS',
      title: 'Midweek Gathering',
      time: '6:00 PM – 9:30 PM',
      note: 'Room A110 (park in the south parking lot)',
    },
  ];
}