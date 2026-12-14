import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CHURCH_CENTER_GIVING_URL, CHURCH_CENTER_LOGIN_URL } from '../shared/church-center.urls';
import { CONTACT_EMAIL, CONTACT_MAILTO, SITE_NAME } from '../shared/site.constants';

export interface FooterColumn {
  readonly title: string;
  readonly links: readonly FooterLink[];
}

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
  readonly contactEmail = CONTACT_EMAIL;
  readonly year = new Date().getFullYear();

  readonly columns: readonly FooterColumn[] = [
    {
      title: 'Visit',
      links: [
        {
          label: '626 W Olive St, Rogers, AR 72756',
          href: 'https://www.google.com/maps/search/?api=1&query=626+W+Olive+St,+Rogers,+AR+72756',
        },
        { label: 'Service times & directions', route: '/about' },
        { label: 'Plan a visit', route: '/about' },
        { label: 'About us', route: '/about' },
      ],
    },
    {
      title: 'Community',
      links: [
        { label: 'About us', route: '/about' },
        { label: 'Our beliefs', route: '/about' },
        { label: 'Events', route: '/events' },
      ],
    },
    {
      title: 'Connect',
      links: [
        { label: 'Call (479) 636-3451', href: 'tel:+14796363451' },
        { label: CONTACT_EMAIL, href: CONTACT_MAILTO },
        { label: 'Giving', href: CHURCH_CENTER_GIVING_URL },
        { label: 'Member Login', href: CHURCH_CENTER_LOGIN_URL },
        { label: 'Contact', href: CONTACT_MAILTO },
      ],
    },
  ];

  readonly socials: readonly FooterLink[] = [
    { label: 'About us', route: '/about' },
    { label: 'Events', route: '/events' },
    { label: 'Email', href: CONTACT_MAILTO },
  ];
}