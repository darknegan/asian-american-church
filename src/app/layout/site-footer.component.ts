import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CHURCH_CENTER_GIVING_URL, CHURCH_CENTER_LOGIN_URL } from '../shared/church-center.urls';
import { CONTACT_EMAIL, SITE_NAME } from '../shared/site.constants';

export interface FooterNavLink {
  readonly label: string;
  readonly route?: string;
  readonly href?: string;
}

@Component({
  selector: 'app-site-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './site-footer.component.html',
  styleUrl: './site-footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooterComponent {
  readonly footerLogoSrc = 'gcc-logo-horizontal-white.png';
  readonly siteName = SITE_NAME;
  readonly year = new Date().getFullYear();
  readonly contactEmail = CONTACT_EMAIL;
  readonly givingUrl = CHURCH_CENTER_GIVING_URL;
  readonly memberLoginUrl = CHURCH_CENTER_LOGIN_URL;

  readonly navLinks: readonly FooterNavLink[] = [
    { label: 'HOME', route: '/' },
    { label: 'ABOUT', route: '/about' },
    { label: 'LEADERSHIP', route: '/leadership' },
    { label: 'EVENTS', route: '/events' },
    { label: 'MEMBER LOGIN', href: CHURCH_CENTER_LOGIN_URL },
    { label: 'GIVE', href: CHURCH_CENTER_GIVING_URL },
  ];
}