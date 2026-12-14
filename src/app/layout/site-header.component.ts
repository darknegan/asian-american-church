import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { CHURCH_CENTER_GIVING_URL } from '../shared/church-center.urls';
import { CONTACT_MAILTO } from '../shared/site.constants';

export interface NavItem {
  readonly label: string;
  readonly path?: string;
  readonly href?: string;
  readonly exact?: boolean;
}

@Component({
  selector: 'app-site-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './site-header.component.html',
  styleUrl: './site-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeaderComponent {
  readonly contactMailto = CONTACT_MAILTO;
  readonly headerLogoSrc = 'gcc-logo-horizontal.png';
  readonly headerLogoSrcset =
    'gcc-logo-horizontal.png 1x, gcc-logo-horizontal@2x.png 2x';

  readonly navItems: readonly NavItem[] = [
    { label: 'Home', path: '/', exact: true },
    { label: 'About', path: '/about' },
    { label: 'Events', path: '/events' },
    { label: 'Give', href: CHURCH_CENTER_GIVING_URL },
  ];

  readonly mobileOpen = signal(false);

  toggleMobile(): void {
    this.mobileOpen.update((open) => !open);
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }
}
