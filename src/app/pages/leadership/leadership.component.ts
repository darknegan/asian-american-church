import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface LeaderSlot {
  readonly name: string;
  readonly role: string;
  readonly bio: string;
  readonly imageFirst: boolean;
}

@Component({
  selector: 'app-leadership',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './leadership.component.html',
  styleUrl: './leadership.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeadershipComponent {
  readonly leaders: readonly LeaderSlot[] = [
    {
      name: '[Leader name]',
      role: '[Role]',
      bio: '[Bio — copy pending]',
      imageFirst: false,
    },
    {
      name: '[Leader name]',
      role: '[Role]',
      bio: '[Bio — copy pending]',
      imageFirst: true,
    },
    {
      name: '[Leader name]',
      role: '[Role]',
      bio: '[Bio — copy pending]',
      imageFirst: false,
    },
  ];
}