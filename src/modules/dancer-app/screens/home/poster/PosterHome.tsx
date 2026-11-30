import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { accountContactHref } from '@/lib/accountDeletionCopy';
import { CANCELLED_REFUND_LINE, ticketQrShown } from '@/modules/tickets/ticketCardStatus';
import type { MyDancerEdit } from '../../../api/types';
import { DANCER_TABS } from '../../../shell/routes';
import { linkPrefill } from '../../onboarding/bioModel';
import { NEXT_LABEL, profileProgress } from '../../onboarding/profileProgress';
import { doorDate } from '../../tickets/cardKit';
import type { CardTicket } from '../../tickets/model';
import { useTicketCard } from '../../tickets/useTicketCard';
import { rowLine } from '../homeTicket';
import PosterStubs, { stubStatusAt } from './PosterStubs';
import './posterHome.css';

const tabPath = (id: 'nights' | 'me') => DANCER_TABS.find((t) => t.id === id)?.path ?? '/app';

/** "2", "2 and 3" for the ticket numbers in a hint line. */
const nums = (ns: number[]): string => (ns.length < 2 ? String(ns[0]) : `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`);

const Hero = ({ stamp, kick, name, date }: { stamp?: boolean; kick?: string; name: string | null; date: string | null }) => (
  <div className="hero">
    {stamp ? <div className="stamp">You&rsquo;re booked</div> : kick ? <div className="kick">{kick}</div> : null}
    {name && <div className={`ename${name.length > 40 ? ' long' : ''}`}>{name}</div>}
    {date && <div className="when">{date}</div>}
  </div>
);

const Box = ({ children, testId }: { children: ReactNode; testId: string }) => (
  <div className="pay" data-testid={testId}><div>{children}</div></div>
);

type Props = { profile: MyDancerEdit; went: number | null; rate: ReactNode };

/** The after-pay Home in the Gig Poster look (S3). Reads only what Home already reads. */
const PosterHome = ({ profile, went, rate }: Props) => {
  const { view, retry } = useTicketCard();
  const hero = (kick?: string) => <Hero kick={kick ?? 'Your order'} name={null} date={null} />;
  let body: ReactNode;

  if (view.kind === 'loading' || view.kind === 'pending' || view.kind === 'processing') {
    body = (
      <>
        {hero()}
        <div className="pay" role="status" data-testid="poster-home-status">
          <div className="spin" aria-hidden="true" />
          <div>
            <b>Confirming your payment&hellip;</b>
            <span>Usually a few seconds, longer on a slow connection. Do not pay again &mdash; your ticket appears here by itself.</span>
          </div>
        </div>
        <PosterStubs tickets={[]} ghost />
      </>
    );
  } else if (view.kind === 'failed') {
    body = (
      <>
        {hero()}
        <div className="fail" role="alert" data-testid="poster-home-alert">
          <span className="x">Payment didn&rsquo;t go through</span>
          <p><b>Nothing was charged</b> &mdash; you will not be charged twice if you try again.</p>
          <div className="acts">
            {view.eventId && <Link className="btn" to={`/event/${encodeURIComponent(view.eventId)}`}>Try again</Link>}
            <a className="btn ghost" href={accountContactHref('Help with my order')}>Get help</a>
          </div>
        </div>
      </>
    );
  } else if (view.kind !== 'tickets') {
    body = (
      <>
        {hero()}
        <Box testId="poster-home-plain">
          <b>{rowLine(view)}</b>
          {view.kind === 'qr_error' && <button type="button" className="btn ink" onClick={retry}>Try again</button>}
        </Box>
      </>
    );
  } else {
    const tickets: CardTicket[] = view.tickets;
    const statuses = tickets.map((t) => stubStatusAt(t));
    const anyValid = statuses.some(ticketQrShown);
    const cancelled = statuses.includes('event_cancelled');
    const first = tickets[0];
    const refunded = statuses.flatMap((s, k) => (s === 'refunded' ? [k + 1] : []));
    const valid = statuses.flatMap((s, k) => (s === 'valid' ? [k + 1] : []));
    const finished = !anyValid && !cancelled && refunded.length === 0;
    const progress = profileProgress({ photo: Boolean(profile.avatar_url), startedYear: profile.dance_started_year, styles: profile.favorite_styles, partnerAnswered: profile.looking_for_partner != null, bio: profile.bio ?? '', link: linkPrefill(profile) });
    const hints: string[] = [];
    if (refunded.length > 0 && valid.length > 0) {
      hints.push(`${refunded.length > 1 ? 'Tickets' : 'Ticket'} ${nums(refunded)} ${refunded.length > 1 ? 'were' : 'was'} refunded to your card. ${valid.length > 1 ? 'Tickets' : 'Ticket'} ${nums(valid)} still ${valid.length > 1 ? 'get' : 'gets'} you in.`);
    }
    if (cancelled) hints.push(CANCELLED_REFUND_LINE);
    body = (
      <>
        <Hero stamp={anyValid} kick={finished ? 'Last night out' : 'Your order'} name={first.eventTitle} date={doorDate(first.eventDate)} />
        <PosterStubs tickets={tickets} />
        {hints.map((h) => <div className="hint" key={h} data-testid="poster-home-hint">{h}</div>)}
        {anyValid && progress.pct < 100 && (
          <div className="nudge slim" data-testid="poster-home-profile">
            <div className="pct">{progress.pct}%<small>Profile</small></div>
            <p>{progress.next ? `Next: ${NEXT_LABEL[progress.next]}.` : 'Finish your profile.'}</p>
            <Link to={tabPath('me')}>Finish profile</Link>
          </div>
        )}
        {finished && rate && <div className="ratewrap" data-testid="poster-home-rate">{rate}</div>}
        {finished && typeof went === 'number' && (
          <div className="plans">
            <Link className="row" to={tabPath('nights')}>
              <div className="v">{went}</div>
              <div className="k">nights attended</div>
            </Link>
          </div>
        )}
      </>
    );
  }
  return <div className="ph" data-testid="poster-home">{body}</div>;
};

export default PosterHome;
