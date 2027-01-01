import { Suspense, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { photoScreenHref } from '@/lib/authRouting';
import type { MyDancerEdit } from '../../../api/types';
import { DANCER_HOME, DANCER_TABS } from '../../../shell/routes';
import { progressCountEnabled } from '../../../api/nextStep';
import { ISO_DAY, dateParts, inDaysLabel, nightsPath } from '../../nights/nightsDates';
import { nextNight } from '../../nights/nightsModel';
import { PARTY_WEEK_ENABLED } from '../../nights/partyWeekApi';
import { PartyWeekPicker } from '../../nights/partyWeekPickerLazy';
import { useMyNights } from '../../nights/useMyNights';
import { doorDate } from '../../tickets/cardKit';
import { homeTicketNote, type CardTicket } from '../../tickets/model';
import { ProfileBox } from '../../tickets/ProfileBox';
import type { ThingsLeft } from '../../tickets/useThingsLeft';
import { useTicketCard } from '../../tickets/useTicketCard';
import PhotoNudgeCard from '../../photo/PhotoNudgeCard';
import { SHARE_PHOTO_REASON, photoNudgeDue, usePhotoNudge } from '../../photo/photoNudge';
import { shareOrCopy } from '../../options/optionsModel';
import { pageModel } from '../../page/pageModel';
import { PAGE_PATH, attendedLabel, homeCView, morePlansLabel } from '../homeFocus';
import type { HeroNight } from '../homeParts';
import { ticketQrShown } from '@/modules/tickets/ticketCardStatus';
import { DANCER_RATE_ENABLED } from '../../nights/heldRatings';
import RateInvite from '../RateInvite';
import FinishLink, { FinishLine } from './FinishLink';
import PosterStubs, { HOME_ONE_CARD_ENABLED, stubStatusAt } from './PosterStubs';
import './posterHomePlain.css';

const MAX_STAMPS = 13;
const TILT = [-8, 5, -3, 7, -6, 2, -10, 4, -4, 9, -7, 3, -5];
const SHAPE = ['', ' ink', '', ' sq'];

const Arrow = () => (
  <svg className="ico ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

const tabPath = (id: 'nights' | 'me') => DANCER_TABS.find((t) => t.id === id)?.path ?? '/app';

/** doorDate without the year: "Friday 27 November". */
const posterDate = (d: string | null): string | null => { const s = doorDate(d); return s ? s.replace(/ \d{4}$/, '') : s; };

type Props = {
  profile: MyDancerEdit;
  went: number | null;
  night: HeroNight | null;
  goingCount: number | null;
  focusLoading: boolean;
  alerts?: ReactNode;
  rate: ReactNode;
  wentError?: boolean;
  onRetryWent?: () => void;
  /** What the box under the ticket says; 'reading' shows neither box nor percent nudge yet. */
  things?: ThingsLeft | 'reading' | null;
};

/** Plain Home (no ?o=) in the Gig Poster look (S7): mockup sections 02, 03, 03B. Reads only what Home reads, plus the Nights list for the stamps. */
const PosterHomePlain = ({ profile, went, night, goingCount, focusLoading, alerts, rate, wentError, onRetryWent, things = null }: Props) => {
  const { view, retry } = useTicketCard();
  const note = homeTicketNote(view);
  const mine = useMyNights();
  const todayKey = mine.todayKey;
  const v = homeCView(profile, { went, night, goingCount });
  const shareUrl = pageModel(profile).url;
  const [shared, setShared] = useState<'idle' | 'copied' | 'manual'>('idle');
  const sharing = useRef(false);
  const pct = profile.strength.pct;
  const photoDue = photoNudgeDue(profile);
  const photo = usePhotoNudge(photoDue);

  // Newest first: the list order is not promised.
  const past = [...mine.nights.past].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const listKnown = mine.on && !mine.isLoading && !mine.isError;
  // History is known from the stats number OR from the loaded going list; the list is only complete under its 100-row cap.
  const capped = past.length >= 100;
  const hasHistory = past.length > 0 || (went ?? 0) > 0;
  const historyKnown = went !== null || listKnown;
  const brandNew = !hasHistory && (went === 0 || listKnown);
  const count: number = listKnown && !capped && past.length > 0 ? past.length : (went ?? past.length);
  const last = past[0] ?? null;
  const lastShown = hasHistory && last !== null;
  const thisYear = listKnown && !capped ? past.filter((n) => n.date?.slice(0, 4) === todayKey.slice(0, 4)).length : null;

  const ticketNight: CardTicket | null = view.kind === 'tickets' && view.tickets.length > 0 ? view.tickets[0] : null;
  const tickets = view.kind === 'tickets' && ticketNight
    ? view.tickets.filter((t) => t.eventTitle === ticketNight.eventTitle && t.eventDate === ticketNight.eventDate)
    : [];
  const loading = view.kind === 'loading' || focusLoading;

  const partyOn = PARTY_WEEK_ENABLED();
  const ticketDates = [...new Set(tickets.filter((t) => ticketQrShown(stubStatusAt(t)) && t.eventDate && ISO_DAY.test(t.eventDate)).map((t) => t.eventDate as string))];
  const startDate = ticketNight?.eventDate && ISO_DAY.test(ticketNight.eventDate) ? ticketNight.eventDate : null;

  const nameClass = (s: string) => `ename${s.length > 40 ? ' long' : ''}`;
  let top: ReactNode = null;
  let planned = false;

  const oneCard = HOME_ONE_CARD_ENABLED();
  if (loading && oneCard) {
    top = <div role="status" data-testid="poster-plain-loading"><PosterStubs tickets={[]} ghost /></div>;
  } else if (loading) {
    top = <div className="load" role="status" data-testid="poster-plain-loading">Loading&hellip;</div>;
  } else if (ticketNight) {
    planned = true;
    const key = ticketNight.eventDate && ISO_DAY.test(ticketNight.eventDate) ? ticketNight.eventDate : null;
    const kick = key ? `${dateParts(key).fullWeekday} \u00B7 ${inDaysLabel(key, todayKey)}` : null;
    top = oneCard ? <PosterStubs tickets={tickets} todayKey={todayKey} /> : (
      <>
        <div className="hero" data-testid="poster-plain-hero">
          {kick && <div className="kick">{kick}</div>}
          {ticketNight.eventTitle && <div className={nameClass(ticketNight.eventTitle)}>{ticketNight.eventTitle}</div>}
          {posterDate(ticketNight.eventDate) && <div className="when">{posterDate(ticketNight.eventDate)}</div>}
        </div>
        <PosterStubs tickets={tickets} />
      </>
    );
  } else if (night) {
    planned = true;
    // No start time on Home: the date and venue come from the Nights list, not from night.place.
    const next = nextNight(mine.nights.upcoming);
    const nextKey = next?.date ?? null;
    const nextKick = nextKey ? `${dateParts(nextKey).fullWeekday} \u00B7 ${inDaysLabel(nextKey, todayKey)}` : night.inDays;
    const nextWhen = [posterDate(nextKey), next?.venue ?? null].filter(Boolean).join(' \u00B7 ');
    top = (
      <div className="hero" data-testid="poster-plain-hero">
        <div className="kick">{nextKick}</div>
        <div className={nameClass(night.name)}>{night.name}</div>
        {nextWhen && <div className="when">{nextWhen}</div>}
        <Link className="btn" to={night.href ?? nightsPath()}>Open the night</Link>
      </div>
    );
  } else if (!historyKnown && wentError && !mine.isLoading) {
    top = (
      <div className="hist">
        <div className="kick">Your dance history</div>
        <div className="load" role="alert" data-testid="poster-plain-hist-error">Could not load your history.</div>
        <button type="button" className="btn" style={{ minHeight: 44 }} data-testid="poster-plain-hist-retry" onClick={() => onRetryWent?.()}>Try again</button>
      </div>
    );
  } else if (!historyKnown) {
    top = <div className="hist"><div className="kick">Your dance history</div><div className="load" role="status" data-testid="poster-plain-hist-loading">Loading&hellip;</div></div>;
  } else if (!hasHistory && !brandNew) {
    top = null;
  } else {
    const shown = past.slice(0, MAX_STAMPS);
    const extra = past.length - shown.length;
    top = (
      <>
        <div className="hist" data-testid="poster-plain-hist">
          <div className="kick">Your dance history</div>
          {lastShown && last && (
            <div className="last" data-testid="poster-plain-last">
              <small>Last night you went</small>
              <div className="nn">{last.name}</div>
              {last.date && <div className="ww">{posterDate(last.date)}</div>}
              {last.venue && <div className="vv">{last.venue}</div>}
              {rate && <div className="rt">{rate}</div>}
            </div>
          )}
          <div className="tally" style={hasHistory ? undefined : { marginTop: 8 }}>
            <div className={`bn${hasHistory ? '' : ' zero'}`}>{hasHistory ? count : 0}</div>
            <div className="bl">nights<br />out</div>
            {/* Switch on (F8): a dancer with no nights sees one zero, not "0 nights out" beside "0 this year". */}
            {(hasHistory || !progressCountEnabled()) && (hasHistory ? thisYear : 0) !== null && <div className="yr"><b>{hasHistory ? thisYear : 0}</b>this year</div>}
          </div>
          {shown.length > 0 ? (
            <div className="wall" aria-label="Stamps: one per night attended" data-testid="poster-plain-wall">
              <div className="wh"><b>Stamps</b><Link to={tabPath('nights')}>See all {count}</Link></div>
              <div className="stmps">
                {shown.map((n, k) => {
                  const p = n.date ? dateParts(n.date) : null;
                  return (
                    <span key={n.occurrenceId} className={`sm${SHAPE[k % SHAPE.length]}`} style={{ transform: `rotate(${TILT[k % TILT.length]}deg)` }} data-testid="poster-plain-stamp">
                      <b>{p ? p.day : '?'}</b><i>{p ? p.month : ''}</i>
                    </span>
                  );
                })}
                {extra > 0 && <Link className="sm more" to={tabPath('nights')} data-testid="poster-plain-more"><b>+{extra}</b><i>more</i></Link>}
              </div>
            </div>
          ) : brandNew ? (
            <div className="wall empty-w" aria-label="No stamps yet" data-testid="poster-plain-wall">
              <div className="wh"><b>Stamps</b></div>
              <div className="stmps">
                {[-6, 4, -2, 7, -5, 3, -8].map((r, k) => <span key={r} className={`sm void${k === 1 || k === 4 ? ' sq' : ''}`} style={{ transform: `rotate(${r}deg)` }} data-testid="poster-plain-void" />)}
              </div>
              <p>Your first night out will show here.</p>
            </div>
          ) : null}
        </div>
        {view.kind === 'none' && (
          <div className="spot" data-testid="poster-plain-spot">
            <div className="qph"><svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg></div>
            <div><b>Your next ticket lands here</b><span>Buy one on the calendar and its QR shows up on this spot.</span></div>
          </div>
        )}
      </>
    );
  }

  // Nothing left to ask, only the photo missing: "Finish" and "Finish profile" open the photo screen, not Me.
  const photoHref = photoScreenHref(DANCER_HOME);
  const meLink = photoDue ? photoHref : tabPath('me');
  // The "Add your photo" card takes the thin line's place while it shows; "Not now" brings the line back.
  // The things-left box takes the same slot, and then nothing else asks.
  const ask = things && things !== 'reading' && !loading && !note ? <ProfileBox left={things} /> : null;
  const photoCard = things ? ask : !loading && photo.show ? <PhotoNudgeCard to={photoHref} onNotNow={photo.notNow} /> : null;
  const nudge = pct >= 100 || loading || photoCard || things ? null : !planned && brandNew && pct < 50 ? (
    <div className="nudge" data-testid="poster-plain-nudge-full">
      <div className="pct">{pct}%<small>Profile</small></div>
      <div>
        <p>This is your Home &mdash; your tickets stay here. Finish your profile so dancers know who you are.</p>
        <FinishLink profile={profile} className="btn" otherwise={meLink}>Finish profile</FinishLink>
      </div>
    </div>
  ) : (
    <div className="nudge slim" data-testid="poster-plain-nudge-slim">
      <div className="pct">{pct}%</div>
      <FinishLine profile={profile} />
      <FinishLink profile={profile} otherwise={meLink}>Finish<svg className="ico" viewBox="0 0 24 24" style={{ width: 18, height: 18 }} aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></FinishLink>
    </div>
  );

  return (
    <div className="pp" data-testid="poster-home-plain">
      {note?.failed && (
        <div className="hist">
          <div className="kick">Your tickets</div>
          <div className="load" role="alert" data-testid="poster-plain-ticket-error">{note.text}</div>
          <button type="button" className="btn" style={{ minHeight: 44 }} data-testid="poster-plain-ticket-retry" onClick={retry}>Try again</button>
        </div>
      )}
      {note && !note.failed && <div className="load" role="status" data-testid="poster-plain-order">{note.text}</div>}
      <div className="alerts">{alerts}</div>
      {!ticketNight && photoCard}
      {top}
      {ticketNight && photoCard}
      {!loading && !rate && DANCER_RATE_ENABLED() && <RateInvite />}
      {!loading && partyOn && <Suspense fallback={null}><PartyWeekPicker where="home" ticketDates={ticketDates} startDate={startDate} /></Suspense>}
      {!loading && rate && (planned || !lastShown) && <div className="ratebox" data-testid="poster-plain-rate">{rate}</div>}
      {nudge}
      {!loading && (
        <div className="plans">
          {v.morePlans !== null && (
            <Link className="row" to={nightsPath()} data-testid="poster-plain-more-plans">
              <div className="k">{morePlansLabel(v.morePlans)}<small>See them in Nights</small></div>
              <Arrow />
            </Link>
          )}
          {planned && v.attended.kind === 'count' && (
            <div className="row" data-testid="poster-plain-attended">
              <div className="v">{v.attended.n}</div>
              <div className="k">{attendedLabel(v.attended.n).replace(/^\d+ /, '')}</div>
            </div>
          )}
          {v.share.enabled && shareUrl !== null ? (
            <>
              <button
                type="button"
                className="row"
                data-testid="poster-plain-share"
                onClick={async () => {
                  if (sharing.current) return;
                  sharing.current = true;
                  try {
                    const out = await shareOrCopy(shareUrl, 'My dancer page');
                    setShared(out === 'copied' || out === 'manual' ? out : 'idle');
                  } finally {
                    sharing.current = false;
                  }
                }}
              >
                <span className="k">Share my page<small>Send your page to a dance partner.</small></span>
                <svg className="ico ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5" /></svg>
              </button>
              {shared === 'copied' && <p role="status" className="shared-note" data-testid="poster-plain-share-copied">Link copied</p>}
              {shared === 'manual' && (
                <input readOnly value={shareUrl} aria-label="Link to my page" data-testid="poster-plain-share-field" className="shared-field" onFocus={(e) => e.currentTarget.select()} />
              )}
            </>
          ) : (
            <div className="row dis" aria-disabled="true" data-testid="poster-plain-share-off">
              <div className="k">Share my page<small>{photoDue && profile.is_active ? SHARE_PHOTO_REASON : v.share.reason ?? pageModel(profile).disabledReason ?? ''}</small></div>
            </div>
          )}
          <Link className="row" to={PAGE_PATH} data-testid="poster-plain-preview">
            <div className="k">Preview my page<small>How it looks and who visited.</small></div>
            <Arrow />
          </Link>
        </div>
      )}
    </div>
  );
};

export default PosterHomePlain;
