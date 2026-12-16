import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { CHURCH_CENTER_GIVING_URL, CHURCH_CENTER_LOGIN_URL } from '../shared/church-center.urls';

export interface NavItem {
  readonly label: string;
  readonly path: string;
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
  readonly headerLogoSrc = 'gcc-logo-horizontal.png';
  readonly headerLogoSrcset =
    'gcc-logo-horizontal.png 1x, gcc-logo-horizontal@2x.png 2x';
  readonly givingUrl = CHURCH_CENTER_GIVING_URL;
  readonly memberLoginUrl = CHURCH_CENTER_LOGIN_URL;

  readonly navItems: readonly NavItem[] = [
    { label: 'HOME', path: '/', exact: true },
    { label: 'ABOUT', path: '/about' },
    { label: 'LEADERSHIP', path: '/leadership' },
    { label: 'EVENTS', path: '/events' },
  ];

  readonly mobileOpen = signal(false);

  toggleMobile(): void {
    this.mobileOpen.update((open) => !open);
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }
}