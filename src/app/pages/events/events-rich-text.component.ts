import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { DescriptionSegment } from './events-description';

@Component({
  selector: 'app-events-rich-text',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (seg of segments(); track $index) {
    @if (seg.kind === 'bold') {
      <strong>{{ seg.value }}</strong>
    } @else {
      {{ seg.value }}
    }
  }`,
})
export class EventsRichTextComponent {
  readonly segments = input.required<readonly DescriptionSegment[]>();
}