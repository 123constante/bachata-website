/**
 * For organisers (site structure S3c-2): one place an organiser lands -
 * list an event, sign in, sell tickets, run a raffle. Server-rendered via
 * app/routes/for-organisers.tsx, which owns the head from SEO_INPUT.
 */
import type { ReactNode } from 'react';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { flags } from '@/lib/featureFlags';
import { SITE_ORIGIN, type SeoInput } from '@/lib/seo';
import { WHATSAPP_GET_LISTED_URL } from '@/lib/contactLinks';
import { ADD_EVENTS_PATH } from '@/lib/accountRouting';
import { buildSignInHref } from '@/lib/authRouting';

export const SEO_INPUT: SeoInput = {
  title: 'Sell Tickets for Your Bachata Event in London | Bachata Calendar',
  description: 'List your bachata event in London, sell tickets online, run raffles and manage it all from your phone.',
  canonical: `${SITE_ORIGIN}/for-organisers`,
};

// No buildBreadcrumbs route id for this page yet (siteIa.ts is out of scope for
// this slice), so pass the two-item trail directly.
const BREADCRUMBS = [{ label: 'Home', path: '/' }, { label: 'For organisers' }];

const BUTTON_CLASS =
  'flex w-full min-h-[44px] items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground';

interface CardProps {
  emoji: string;
  title: string;
  line: string;
  label: string;
  href: string;
  external?: boolean;
  /** A small line under the button. */
  children?: ReactNode;
}

const Card = ({ emoji, title, line, label, href, external, children }: CardProps) => (
  <li className="rounded-lg border bg-card p-3 space-y-2">
    <div>
      <p className="text-sm font-bold">
        <span aria-hidden="true">{emoji}</span> {title}
      </p>
      <p className="text-sm text-muted-foreground">{line}</p>
    </div>
    <a
      href={href}
      className={BUTTON_CLASS}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {label}
    </a>
    {children}
  </li>
);

const ForOrganisers = () => {
  const signInHref = buildSignInHref('/account');
  return (
    <GlobalLayout breadcrumbs={BREADCRUMBS}>
      <main className="mx-auto max-w-3xl p-3 space-y-3">
        <header className="space-y-1">
          <h1 className="text-xl font-bold">For organisers</h1>
          <p className="text-sm text-muted-foreground">
            Put your classes, parties and festivals in front of London&rsquo;s bachata dancers.
          </p>
        </header>
        <ul className="space-y-3">
          {flags.organiserDoor ? (
            <Card emoji={'\u{1F4C5}'} title="List your event" line="Add your events in minutes." label="Add your events" href={ADD_EVENTS_PATH}>
              <p className="text-center text-sm text-muted-foreground">
                Or{' '}
                <a href={WHATSAPP_GET_LISTED_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center underline underline-offset-2">
                  message us on WhatsApp
                </a>
              </p>
            </Card>
          ) : (
            <Card
              emoji={'\u{1F4C5}'}
              title="List your event"
              line="Send us the details on WhatsApp and we add it to the calendar."
              label="Message us on WhatsApp"
              href={WHATSAPP_GET_LISTED_URL}
              external
            />
          )}
          <Card
            emoji={'\u{1F511}'}
            title="Your organiser account"
            line="Sign in to edit your events and see who&rsquo;s going."
            label="Sign in"
            href={signInHref}
          />
          {flags.organiserTicketing && (
            <Card
              emoji={'\u{1F39F}\u{FE0F}'}
              title="Sell tickets"
              line="Sign in, open your event and switch tickets on."
              label="Sign in to sell tickets"
              href={signInHref}
            />
          )}
          {flags.rafflesPage && (
            <Card
              emoji={'\u{1F381}'}
              title="Run a raffle"
              line="Give away a prize at your night and pick the winner on the spot."
              label="See raffles"
              href="/raffles"
            />
          )}
        </ul>
      </main>
    </GlobalLayout>
  );
};

export default ForOrganisers;
