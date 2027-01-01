import { Suspense, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { photoScreenHref } from '@/lib/authRouting';
import { CANCELLED_REFUND_LINE, ticketQrShown } from '@/modules/tickets/ticketCardStatus';
import type { MyDancerEdit } from '../../../api/types';
import { DANCER_HOME, DANCER_TABS } from '../../../shell/routes';
import { messageUsUrl, HELP_MESSAGE } from '../../options/optionsModel';
import { PARTY_WEEK_ENABLED } from '../../nights/partyWeekApi';
import { ISO_DAY } from '../../nights/nightsDates';
import { PartyWeekPicker } from '../../nights/partyWeekPickerLazy';
import { photoNudgeDue } from '../../photo/photoNudge';
import { doorDate } from '../../tickets/cardKit';
import { CARD_COPY, type CardTicket } from '../../tickets/model';
import { ProfileBox } from '../../tickets/ProfileBox';
import type { ThingsLeft } from '../../tickets/useThingsLeft';
import { useTicketCard } from '../../tickets/useTicketCard';
import { rowLine } from '../homeTicket';
import FinishLink from './FinishLink';
import PosterStubs, { HOME_ONE_CARD_ENABLED, stubStatusAt } from './PosterStubs';
import './posterHome.css';

/** doorDate without the year: the spec shows "Friday 27 November". */
const posterDate = (d: string | null): string | null => { const s = doorDate(d); return s ? s.replace(/ \d{4}$/, '') : s; };

const Arrow = () => (
  <svg className="ico ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);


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

/** `things`: what the box under the tickets says; 'reading' shows neither box nor percent nudge yet. */
type Props = { profile: MyDancerEdit; went: number | null; rate: ReactNode; alerts?: ReactNode; things?: ThingsLeft | 'reading' | null };

/** The after-pay Home in the Gig Poster look (S3). Reads only what Home already reads. */
const PosterHome = ({ profile, went, rate, alerts, things = null }: Props) => {
  const { view, retry } = useTicketCard();
  const hero = (kick?: string) => <Hero kick={kick ?? 'Your order'} name={null} date={null} />;
  let body: ReactNode;
  const ask = things && things !== 'reading' ? <ProfileBox left={things} /> : null;

  if (view.kind === 'loading' || view.kind === 'pending' || view.kind === 'processing') {
    const free = view.kind === 'pending' && view.free;
    body = (
      <>
        {hero()}
        <div className="pay" role="status" data-testid="poster-home-status">
          <div className="spin" aria-hidden="true" />
          {free ? (
            <div><b>{CARD_COPY.pendingFree}</b></div>
          ) : (
            <div>
              <b>Confirming your payment&hellip;</b>
              <span>Usually a few seconds, longer on a slow connection. Do not pay again &mdash; your ticket appears here by itself.</span>
            </div>
          )}
        </div>
        <PosterStubs tickets={[]} ghost />
      </>
    );
  } else if (view.kind === 'failed') {
    body = (
      <>
        {hero()}
        <div className="fail" role="alert" data-testid="poster-home-alert">
          {view.free ? (
            <p>{CARD_COPY.failedFree}</p>
          ) : (
            <>
              <span className="x">Payment didn&rsquo;t go through</span>
              <p><b>Nothing was charged</b> &mdash; you will not be charged twice if you try again.</p>
            </>
          )}
          <div className="acts">
            {view.eventId && <Link className="btn" to={`/event/${encodeURIComponent(view.eventId)}`}>Try again</Link>}
            <a className="btn ghost" href={messageUsUrl(HELP_MESSAGE)}>Get help</a>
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
        {ask}
      </>
    );
  } else {
    // One night only: a fallback read can mix nights, and the hero names just one.
    const night = view.tickets[0];
    const tickets: CardTicket[] = view.tickets.filter((t) => t.eventTitle === night.eventTitle && t.eventDate === night.eventDate);
    const statuses = tickets.map((t) => stubStatusAt(t));
    const anyValid = statuses.some(ticketQrShown);
    const cancelled = statuses.includes('event_cancelled');
    const first = tickets[0];
    const refunded = statuses.flatMap((s, k) => (s === 'refunded' ? [k + 1] : []));
    const valid = statuses.flatMap((s, k) => (s === 'valid' ? [k + 1] : []));
    const finished = !anyValid && !cancelled && refunded.length === 0;
    const pct = profile.strength.pct;
    const oneCard = HOME_ONE_CARD_ENABLED();
    const hints: string[] = [];
    if (refunded.length > 0 && valid.length > 0) {
      hints.push(`${refunded.length > 1 ? 'Tickets' : 'Ticket'} ${nums(refunded)} ${refunded.length > 1 ? 'were' : 'was'} refunded to your card. ${valid.length > 1 ? 'Tickets' : 'Ticket'} ${nums(valid)} still ${valid.length > 1 ? 'get' : 'gets'} you in.`);
    }
    if (cancelled) hints.push(CANCELLED_REFUND_LINE);
    body = (
      <>
        {oneCard ? (finished && <Hero kick="Last night out" name={null} date={null} />) : <Hero stamp={anyValid} kick={finished ? 'Last night out' : 'Your order'} name={first.eventTitle} date={posterDate(first.eventDate)} />}
        <PosterStubs tickets={tickets} youreBooked={anyValid} />
        {ask}
        {anyValid && PARTY_WEEK_ENABLED() && (
          <Suspense fallback={null}>
            <PartyWeekPicker
              where="home"
              ticketDates={[...new Set(tickets.filter((t, k) => ticketQrShown(statuses[k]) && t.eventDate && ISO_DAY.test(t.eventDate)).map((t) => t.eventDate as string))]}
              startDate={first.eventDate && ISO_DAY.test(first.eventDate) ? first.eventDate : null}
            />
          </Suspense>
        )}
        {hints.map((h) => <div className="hint" key={h} data-testid="poster-home-hint">{h}</div>)}
        {anyValid && pct < 100 && !things && (
          <div className="nudge" data-testid="poster-home-profile">
            <div className="pct">{pct}%<small>Profile</small></div>
            <div>
              <p>This is your Home &mdash; your tickets stay here. Finish your profile so dancers know who you are.</p>
              <FinishLink profile={profile} className="btn" otherwise={photoNudgeDue(profile) ? photoScreenHref(DANCER_HOME) : tabPath('me')}>Finish profile</FinishLink>
            </div>
          </div>
        )}
        {finished && rate && <div className="ratebox" data-testid="poster-home-rate">{rate}</div>}
        {finished && typeof went === 'number' && (
          <div className="plans">
            <Link className="row" to={tabPath('nights')}>
              <div className="v">{went}</div>
              <div className="k">nights attended</div>
              <Arrow />
            </Link>
          </div>
        )}
      </>
    );
  }
  return <div className="ph" data-testid="poster-home"><div className="alerts">{alerts}</div>{body}</div>;
};

export default PosterHome;
