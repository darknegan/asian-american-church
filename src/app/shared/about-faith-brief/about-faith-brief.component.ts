import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { BELIEFS, type Belief } from '../../pages/about/about-beliefs.data';

@Component({
  selector: 'app-about-faith-brief',
  standalone: true,
  templateUrl: './about-faith-brief.component.html',
  styleUrl: './about-faith-brief.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutFaithBriefComponent {
  readonly beliefs: readonly Belief[] = BELIEFS;

  readonly openBelief = signal<string | null>(BELIEFS[0]?.num ?? null);

  toggleBelief(num: string): void {
    this.openBelief.update((current) => (current === num ? null : num));
  }

  isBeliefOpen(num: string): boolean {
    return this.openBelief() === num;
  }
}