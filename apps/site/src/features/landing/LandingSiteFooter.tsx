import { KiwiTeachLogoMark } from './KiwiTeachLogoMark';
import { LandingFooterSocial } from './LandingFooterSocial';
import type { PushMarketingRoute } from './landingPageShared';
import { footerLinkToMarketing } from './landingRoutes';
import { footerColumns, LANDING_CONTACT_EMAIL, LANDING_FOOTER_BLURB } from './theme';

/** Site footer: blurb, contact, social links and link columns. */
export function LandingSiteFooter({
  pushMarketingRoute,
}: {
  pushMarketingRoute: PushMarketingRoute;
}) {
  return (
    <footer className="border-t border-border bg-background px-4 pb-10 pt-16 text-foreground sm:px-6 sm:pt-24">
      <div className="max-w-7xl mx-auto">
        <div className="mb-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-6 lg:gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center gap-3">
              <KiwiTeachLogoMark decorative className="h-10 w-10" />
              <span className="text-2xl font-semibold tracking-tight">KiwiTeach</span>
            </div>
            <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
              {LANDING_FOOTER_BLURB}
            </p>
            <address className="not-italic text-sm leading-relaxed text-muted-foreground">
              <a
                className="block transition-colors hover:text-foreground"
                href={`mailto:${LANDING_CONTACT_EMAIL}`}
              >
                {LANDING_CONTACT_EMAIL}
              </a>
              <a className="block transition-colors hover:text-foreground" href="tel:+917559981999">
                +91 75599 81999
              </a>
            </address>
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Follow us
              </p>
              <LandingFooterSocial />
            </div>
          </div>
          {footerColumns.map((column) => (
            <div key={column.title} className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {column.title}
              </p>
              <ul className="space-y-3">
                {column.links.map((entry) => {
                  if (typeof entry !== 'string') {
                    return (
                      <li key={entry.href}>
                        <a
                          href={entry.href}
                          className="text-muted-foreground transition-colors hover:text-foreground no-underline"
                        >
                          {entry.label}
                        </a>
                      </li>
                    );
                  }
                  const link = entry;
                  const m = footerLinkToMarketing(link);
                  if (m) {
                    return (
                      <li key={link}>
                        <a
                          href={m.href}
                          onClick={(e) => {
                            e.preventDefault();
                            pushMarketingRoute(m.tab);
                          }}
                          className="text-muted-foreground transition-colors hover:text-foreground no-underline"
                        >
                          {link}
                        </a>
                      </li>
                    );
                  }
                  return (
                    <li key={link}>
                      <span className="text-muted-foreground">{link}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center justify-between gap-6 border-t border-border pt-8 md:flex-row">
          <p className="text-sm font-medium text-muted-foreground">
            © 2026 KiwiTeach Learning. All rights reserved.
          </p>
          <div className="flex flex-wrap justify-center gap-5 md:gap-8">
            {[
              'Privacy Policy',
              'Terms of Service',
              'About Us',
              'Contact Us',
              'Authors and Team',
            ].map((label) => {
              const m = footerLinkToMarketing(label === 'Authors and Team' ? 'Our Team' : label);
              if (!m) return null;
              return (
                <a
                  key={label}
                  href={m.href}
                  onClick={(e) => {
                    e.preventDefault();
                    pushMarketingRoute(m.tab);
                  }}
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground no-underline"
                >
                  {label}
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}
