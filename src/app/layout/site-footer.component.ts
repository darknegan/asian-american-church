import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CHURCH_CENTER_GIVING_URL, CHURCH_CENTER_LOGIN_URL } from '../shared/church-center.urls';
import { CONTACT_EMAIL, CONTACT_MAILTO, SITE_NAME } from '../shared/site.constants';

export interface FooterLink {
  readonly label: string;
  readonly href?: string;
  readonly route?: string;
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
  readonly footerLogoSrc = 'gcc-logo-stacked.png';
  readonly siteName = SITE_NAME;
  readonly year = new Date().getFullYear();

  readonly links: readonly FooterLink[] = [
    { label: 'About', route: '/about' },
    { label: 'Events', route: '/events' },
    { label: 'Giving', href: CHURCH_CENTER_GIVING_URL },
    { label: 'Member Login', href: CHURCH_CENTER_LOGIN_URL },
    { label: CONTACT_EMAIL, href: CONTACT_MAILTO },
  ];
}