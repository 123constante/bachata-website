import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { useProfileProgress, PROFILE_WIZARD_PATH } from '@/modules/organiser/shared/profileProgress';
import { dayWord } from '@/modules/organiser/p3/model';
import { fetchDoorNight } from '@/modules/organiser/p3/dash/pastNights';
import { captionOf, nightLinkOf, shareText } from '@/modules/organiser/p3/dash/shareLinks';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { useP3RefLink } from '@/modules/organiser/p3/data/useP3RefLink';
import { useDateProgramme, draftsOf as sessionsOf } from '@/modules/organiser/p3/data/sessions';
import { organiserOfSeries, useStripe } from '@/modules/organiser/p3/tickets/data';
import { P3_TICKET_PATHS } from '@/modules/organiser/p3/tickets/paths';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { NightTimeline } from '@/modules/organiser/p3/new/SheetSession';
import { formOf, nightPerson } from '@/modules/organiser/p3/v2/NightBody';
import { canSetUpPayouts, stripeStateOf } from '@/modules/organiser/tickets/ticketModel';
import type { EventChoice } from '@/modules/organiser/p3/r4/EventChoice';
import { r4EventsOf } from '@/modules/organiser/p3/r4/r4EventsModel';
import { byDateThenName, D2_COPY, r4HomeV2Of, type V2Last, type V2Night } from '@/modules/organiser/p3/r4/r4HomeV2Model';
import { usePaidTicket } from '@/modules/organiser/p3/r4/usePaidTicket';
import { r4StripeCardOf } from '@/modules/organiser/p3/r4/r4StripeCardModel';
import { DeleteDraftSheet } from '@/modules/organiser/p3/r4/DeleteDraftSheet';
import { R4HomeMore } from '@/modules/organiser/p3/r4/R4HomeMore';
import { draftsOf, type V2Draft } from '@/modules/organiser/p3/r4/r4HomeV2Model';
import { KitLoading, KitScreen, StateBlock } from '@/modules/organiser/ui/StateKit';
import { R4_BELL_OPEN } from '@/modules/organiser/p3/r4/R4HomeBell';
import { jobHeroOf, type R4Jobs } from '@/modules/organiser/p3/r4/useR4Jobs';
import { DetailsRow } from '@/modules/organiser/p3/r4/DetailsRow';
import '@/modules/organiser/p3/r4/r4HomeMatch.css';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
import '@/modules/organiser/p3/v2/nightHub.css';
import '@/modules/organiser/p3/theme';
import { ChevronRight } from 'lucide-react';
// NEW (home prompt, approved grid row 6): the "When is it?" sheet from the editor drawing, and the made-up scene for it.
import { WhenSheet } from '../../../editor/WhenSheet';
import { homeSceneOf } from '../data';

const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: 20, color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const NOTE: CSSProperties = { fontSize: 15, color: '#6b5a50', margin: '8px 0 0' };

/** The event name on the home, tappable with a small arrow: opens that event (owner pick 2026-12-22). 44 px tall. */
export function EventNameLink({ seriesId, children }: { seriesId: string; children: ReactNode }) {
  return (
    <Link to={P3_PATHS.event(seriesId)} data-testid="r4-home-event-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 2, minHeight: 44, maxWidth: '100%', color: 'inherit', textDecoration: 'none', font: 'inherit' }}>
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</span>
      <ChevronRight width={16} height={16} aria-hidden="true" style={{ flex: 'none' }} />
    </Link>
  );
}

/** What the Stripe set-up cards say (specs sthalf / stcheck / stmore / stpay); the kinds come from r4StripeCardOf. */
const ST = {
  check: { title: 'Stripe is checking your details', sub: 'This can take a few minutes.', button: 'Check again' },
  more: { title: 'Stripe needs more from you', sub: 'Tickets still sell. Give Stripe what it asks for.', button: 'Open Stripe' },
  pay: { title: 'Money is not reaching your bank', sub: 'Tickets still sell. Stripe is not paying out yet.', button: 'Open Stripe' },
  half: { button: 'Finish setting up' },
} as const;

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((n) => n.slice(0, 3));
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((n) => n.slice(0, 3));
/** "Fri 11 Dec" from an ISO date (the mockup's row sub-line); falls back to the given text if the date is not ISO. */
const shortDay = (iso: string, fallback: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return fallback;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
};

/** Organiser Home, flag organiserMatchHome (needs organiserHomeV2): Design 2 (mockup v15) one hero card per state + the More row. Same model and handlers as R4HomeV2. */
/** `waiting`: the old inline list, given only when the Design 2 bell is not drawn (then there is no "N more jobs" link). */
export function R4HomeMatch({ c, last, clock, jobs, waiting = null }: { c: EventChoice; last: V2Last | null; clock: 'before' | 'night' | 'after'; jobs: R4Jobs; waiting?: ReactNode }) {
  const navigate = useNavigate();
  const [said, setSaid] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [asking, setAsking] = useState<V2Draft | null>(null);
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const { today, page } = c;
  // NEW (home prompt): the first listed event with no coming date gets the one "When is your next one?" prompt.
  const [askWhen, setAskWhen] = useState(false);
  const rows = gone.size ? c.rows.filter((r) => !gone.has(r.id)) : c.rows;
  const askRow = rows.find((r) => r.next === null && r.lifecycle !== 'draft') ?? null;
  const orgId = page?.id ?? null;
  const home = useP3Home();
  const refLink = useP3RefLink(orgId);
  const stripe = useStripe(orgId ?? undefined);
  const sales = stripe.query.isSuccess ? (stripeStateOf(stripe.query.data) === 'connected' ? 'on' : 'off') : 'unknown';
  const canPayouts = canSetUpPayouts(page?.role ?? null);
  const seriesIds = (home.data?.organisers.find((o) => o.id === orgId)?.series ?? page?.series ?? []).map((s) => s.id);
  const paidTicket = usePaidTicket(orgId, seriesIds, sales === 'off' && canPayouts);
  const progress = useProfileProgress(orgId);
  const nights0 = rows.flatMap((r) => {
    const raw = organiserOfSeries(home.data, r.id)?.series.next_dates;
    const dates = raw
      ? raw.map((d) => ({ occ: d.occurrence_id as string | null, date: d.occurrence_date as string, cancelled: d.lifecycle_status === 'cancelled' }))
      : r.next ? [{ occ: null, date: r.next.date, cancelled: r.next.status === 'cancelled' }] : [];
    return dates.filter((d) => !d.cancelled && d.date >= today).map((d) => ({ r, ...d }));
  }).sort((a, b) => byDateThenName({ date: a.date, name: a.r.name, seriesId: a.r.id }, { date: b.date, name: b.r.name, seriesId: b.r.id }));
  const readable = nights0.filter((n) => n.r.lifecycle !== 'draft').slice(0, 3);
  const reads = useQueries({
    queries: readable.map((n) => ({
      queryKey: ['r4-door', n.r.id, n.occ ?? n.date],
      queryFn: () => fetchDoorNight(n.r.id, n.occ),
      enabled: flags.organiserTicketing && sales !== 'off',
      retry: false,
    })),
  });
  const doorOf = (n: (typeof nights0)[number]) => {
    const i = readable.indexOf(n);
    const d = i >= 0 ? reads[i]?.data : undefined;
    return d?.result === 'ok' ? d : null;
  };
  const whenOf = new Map<string, string>();
  const nights: V2Night[] = nights0.map((n) => {
    const first = n.r.next?.date === n.date;
    if (!whenOf.has(n.r.id)) whenOf.set(n.r.id, `${dayWord(n.date, today, first ? n.r.nextStart : null)}, ${first ? n.r.nextTime : ''}`.replace(/, $/, ''));
    return {
      seriesId: n.r.id, occurrenceId: n.occ, name: n.r.name, date: n.date, time: first && n.r.nextStart ? n.r.nextTime : null, draft: n.r.lifecycle === 'draft',
      link: typeof window === 'undefined' ? null : (() => { const l = nightLinkOf(window.location.origin, n.r.publicEventRef); return l ? refLink(l) : null; })(), sold: doorOf(n)?.totalCount ?? null,
    };
  });
  const m = r4HomeV2Of({ clock, today, nights, last, sales, canPayouts, paidTicket, orgId, hadPast: r4EventsOf(rows, today).past.length > 0 });
  const focusIdx = nights0.findIndex((n) => n.r.id === m.card.seriesId);
  const focusDoor = focusIdx >= 0 ? doorOf(nights0[focusIdx]) : null;
  const focusNight = nights.find((n) => n.seriesId === m.card.seriesId) ?? null;
  const b = m.card.button;
  const doShare = async (n: V2Night | undefined) => {
    if (!n?.link) return;
    setSaid(null);
    const out = await shareText(n.name, captionOf(n.name, whenOf.get(n.seriesId) ?? '', n.link), n.link);
    setSaid(out === 'copied' ? 'Link copied. Paste it wherever your group chats.' : null);
  };


  // Payouts cards: one of the Stripe set-up cards (r4StripeCardOf), or connected but payouts off (r4StripeCardOf only says so behind organiserGuardsB).
  const st = r4StripeCardOf({ flagOn: flags.stripeNudgeV2, role: page?.role ?? null, loaded: stripe.query.isSuccess, hasNight: true, row: stripe.query.data });
  const stripeRow = (stripe.query.data ?? {}) as { details_submitted?: unknown };
  const role = page?.role ?? null;
  // SD6: a viewer (not owner / manager) gets the next event only: no Add, no Delete, no jobs, no payouts.
  const viewer = !!page && role !== 'owner' && role !== 'manager';
  const hasEvent = m.face !== 'none';
  const payoutsOff = hasEvent && flags.stripeNudgeV2 && canPayouts && stripe.query.isSuccess && stripeStateOf(stripe.query.data) === 'connected' && (stripe.query.data as { payouts_enabled?: unknown } | null)?.payouts_enabled === false;
  const stripeCard = viewer || !hasEvent ? null : st && (st.kind !== 'more' || flags.organiserTicketing) && st.kind !== 'not_started' ? st : payoutsOff ? ({ kind: 'more', title: '', body: null, pct: null, button: '' } as const) : null;
  const needsMore = stripeCard?.kind === 'more' && stripeRow.details_submitted !== true;
  const draftRow = !viewer && m.card.seriesId && focusNight?.draft ? rows.find((r) => r.id === m.card.seriesId) ?? null : null;
  const goStripe = () => navigate(P3_TICKET_PATHS.getPaid(orgId));
  const goNew = () => navigate(P3_PATHS.createFor(orgId));
  const job = viewer ? null : jobs.page[0] ?? null;

  // SD3 hero order: payouts > go-live > tonight door > jobs > next event share (after / selling) > add.
  // `event` + `nameIn`: the event whose name the hero shows, and where (kicker or big title); that name opens it.
  // Weekly layout: `pill` = the word top right; `night` = the night whose sessions show as blocks; `tiles` = big numbers (number, word), only from a real count.
  type Hero = { event?: string | null; nameIn?: 'kick' | 'big'; kind: string; kick: string | null; mute?: boolean; big: string; sub: string | null; pct?: number; label: string | null; busy: boolean; reason?: string | null; go: () => void; more?: { label: string; go: () => void } | 'events' | 'jobs'; pill?: 'live' | 'draft'; night?: V2Night; tiles?: ReadonlyArray<readonly [string, string]> };
  let hero: Hero;
  if (stripeCard) {
    const k = stripeCard.kind === 'half' ? null : stripeCard.kind === 'waiting' ? ST.check : needsMore ? ST.more : ST.pay;
    hero = { kind: 'payouts', kick: null, big: k ? k.title : stripeCard.title, sub: k ? k.sub : null, pct: stripeCard.pct ?? undefined, label: k ? k.button : ST.half.button, busy: false, go: goStripe };
  } else if (m.face === 'saleoff') {
    hero = { kind: 'payouts', kick: null, big: D2_COPY.salesOffBig, sub: D2_COPY.salesOffSub, label: D2_COPY.salesOff, busy: false, go: goStripe };
  } else if (draftRow && focusNight) {
    const noCover = !draftRow.cover;
    hero = {
      event: focusNight.seriesId, nameIn: 'kick', kind: 'live', pill: 'draft', night: focusNight, kick: `${focusNight.date === today ? 'Tonight' : shortDay(focusNight.date, focusNight.date)} \u00b7 ${focusNight.name}`, big: D2_COPY.liveBig, sub: noCover ? D2_COPY.coverSub : D2_COPY.liveSub,
      label: noCover ? D2_COPY.cover : D2_COPY.live, busy: false, go: () => navigate(noCover ? P3_PATHS.eventDetails(focusNight.seriesId) : P3_PATHS.event(focusNight.seriesId)),
    };
  } else if (m.face === 'tonight') {
    const inn = focusDoor?.inCount;
    const door = () => { if (m.card.seriesId) navigate(P3_PATHS.eventDoor(m.card.seriesId)); };
    hero = {
      event: m.card.seriesId, nameIn: 'kick', kind: b.kind, pill: 'live', night: focusNight ?? undefined, kick: m.card.kicker, big: D2_COPY.doorBig,
      tiles: focusDoor && typeof inn === 'number' ? [[String(inn), 'In'], [String(focusDoor.totalCount), 'Sold']] : undefined, sub: focusDoor && typeof inn === 'number' ? null : m.card.sub,
      label: D2_COPY.door, busy: b.disabled, reason: b.reason, go: door, more: m.card.seriesId && !b.disabled ? { label: D2_COPY.whoIsIn, go: door } : undefined,
    };
  } else if (job) {
    const h = jobHeroOf(job);
    hero = {
      kind: `job-${job.go}`, kick: 'Next job', big: h.big, sub: h.sub, label: job.go === 'resend' && jobs.resend.busyId === job.id ? 'Sending\u2026' : h.button, busy: job.go === 'resend' && jobs.resend.busyId !== null, more: 'jobs',
      go: () => { if (job.go === 'resend') { jobs.resend.run(job.id); return; } const to = jobs.pathOf(job); if (to) navigate(to); },
    };
  } else if (m.face === 'after' && last) {
    const share = b.kind === 'share';
    hero = {
      event: last.seriesId, nameIn: 'kick', kind: b.kind, kick: `${last.name} \u00b7 ${D2_COPY.lastNight}`, mute: true, big: D2_COPY.afterBig, sub: null, tiles: m.card.big === null ? undefined : [[String(m.card.big), 'Came in']],
      label: share ? D2_COPY.afterShare : viewer ? null : D2_COPY.afterAdd, busy: b.disabled, reason: b.reason, go: () => (share ? void doShare(focusNight ?? undefined) : goNew()), more: 'events',
    };
  } else if (m.face === 'selling' && focusNight) {
    hero = {
      // Weekly layout: the date is the big title, the event name sits in the small line (and opens the event).
      event: focusNight.seriesId, nameIn: 'kick', kind: b.kind, pill: 'live', night: focusNight, kick: `${D2_COPY.nextEvent} \u00b7 ${focusNight.name}`, big: shortDay(focusNight.date, focusNight.date),
      // SD7: no sold line when the count is unknown (no read, ticketing off, sales off for this role).
      sub: null, tiles: m.card.big === null ? undefined : [[String(m.card.big), 'Sold']],
      label: D2_COPY.share, busy: b.disabled, reason: b.reason, go: () => void doShare(focusNight), more: 'events',
    };
  } else if (viewer) {
    hero = { kind: 'none', kick: null, big: D2_COPY.viewerEmptyBig, sub: D2_COPY.viewerEmptySub, label: null, busy: false, go: () => undefined };
  } else {
    // No upcoming event: first-time Welcome, or (past only / cancelled only / live with no dates) the "next event" face.
    const first = rows.length === 0;
    hero = { kind: 'add', kick: first ? D2_COPY.welcome : null, big: first ? D2_COPY.firstBig : D2_COPY.nextBig, sub: D2_COPY.addSub, label: D2_COPY.add, busy: false, go: goNew };
  }
  // The hero night's sessions, drawn as blocks like the night page (a read only; nothing shows while it loads or when it fails).
  const prog = useDateProgramme(hero.night?.occurrenceId ?? null);
  const sessions = prog.data ? sessionsOf(prog.data).filter((r) => !r.removed).sort((x, y) => x.start.localeCompare(y.start)).map(formOf) : [];

  if (c.error && rows.length === 0 && flags.organiserMatchStates) return <KitScreen testId="r4-home"><StateBlock kind="error" onRetry={c.retry} /></KitScreen>;
  if (c.error && rows.length === 0) {
    return (
      <div className="r4mh" data-testid="r4-home" data-face="error" data-v2="1" data-mh="1">
        <section className="r4d2 r4d2-err" role="alert" data-testid="r4-home-error">
          <b className="r4d2-big">We could not load your events</b>
          <span className="r4d2-sub">Nothing was changed.</span>
          <button type="button" className="r4d2-main" onClick={c.retry} data-testid="r4-home-primary" data-kind="retry">Try again</button>
        </section>
      </div>
    );
  }
  if (orgId && stripe.query.isPending && flags.organiserMatchStates) return <KitLoading layout="form" onRetry={() => void stripe.query.refetch()} testId="r4-home-skeleton" />;
  if (orgId && stripe.query.isPending) return <div className="r4mh" data-testid="r4-home-skeleton" aria-busy="true"><div className="r4mh-card r4mh-skel" /></div>;

  const draftsHome = home.data ? { ...home.data, organisers: home.data.organisers.map((o) => ({ ...o, series: o.series ?? [] })) } : page ? { organisers: [{ ...page, series: page.series ?? [] }] } : undefined;
  // A draft can be the hero and also be in Drafts.
  const draftsAll = draftsOf(rows, draftsHome);
  const drafts = { shown: draftsAll.shown.map((x) => ({ ...x, day: x.date ? shortDay(x.date, x.date) : null })), total: draftsAll.total };
  const left = progress.data && !progress.data.publishReady ? progress.data.requiredLeft : 0;
  const moreJobs = Math.max(0, jobs.count - 1);
  const events = m.rows.map((r) => {
    const n = nights.find((x) => x.seriesId === r.seriesId && x.date === r.date);
    // `to`: a date chip opens that date; the event page when the date has no id yet.
    return { key: r.key, seriesId: r.seriesId, name: r.name, day: shortDay(r.date, r.day), sold: r.tag ?? r.sold, canShare: !!n?.link, onShare: () => void doShare(n), to: n?.occurrenceId ? P3_PATHS.eventNight(r.seriesId, n.occurrenceId) : P3_PATHS.event(r.seriesId) };
  });
  // Spec 07 (and the mockup's 'none'): no More row on the Add face, unless there are drafts to reach.
  const showMore = viewer ? events.length > 0 : hero.kind !== 'add' || drafts.total > 0;
  // A date chip says the date alone when the small line already names its event; else the date and the name.
  const named = !!hero.event && events.every((r) => r.seriesId === hero.event);
  const night = hero.night;
  // Weekly layout: the two bottom buttons. Dark = the hero's one job; white = where the rest is.
  const main = hero.label ? <button type="button" className="evs-btn evs-share" onClick={hero.go} disabled={hero.busy} data-testid="r4-home-primary" data-kind={hero.kind}>{hero.label}</button> : null;
  const other = hero.more === 'events' ? <Link to={P3_PATHS.events} className="evs-btn evs-see" data-testid="r4-home-all-events">{D2_COPY.allEvents}</Link>
    : hero.more === 'jobs' ? (moreJobs > 0 && !waiting ? <button type="button" className="evs-btn evs-see" onClick={() => window.dispatchEvent(new Event(R4_BELL_OPEN))} data-testid="r4-home-more-jobs">{moreJobs} more {moreJobs === 1 ? 'job' : 'jobs'}</button> : null)
      : hero.more ? <button type="button" className="evs-btn evs-see" onClick={hero.more.go} data-testid="r4-home-ghost">{hero.more.label}</button> : null;
  return (
    <div className="ev2 ev2-look ev2-page evs-page wk wk-tab wk-home" data-testid="r4-home" data-face={m.face} data-v2="1" data-mh="1">
      <div className="evs-top">
        <span />
        {hero.pill && <span className="evs-pill" data-tone={hero.pill === 'draft' ? 'warn' : undefined} data-testid="r4-home-pill">{hero.pill === 'draft' ? 'Draft' : 'Live'}</span>}
      </div>
      <div className="evs-date">
        <div className="evs-mid">
          <h1 className="evs-l1" data-testid="r4-home-title">{hero.event && hero.nameIn === 'big' ? <EventNameLink seriesId={hero.event}>{hero.big}</EventNameLink> : hero.big}</h1>
          {hero.kick && <div className={hero.mute ? 'evs-l2 wk-mute' : 'evs-l2'} data-testid="r4-home-kicker">{hero.event && hero.nameIn === 'kick' ? <EventNameLink seriesId={hero.event}>{hero.kick}</EventNameLink> : hero.kick}</div>}
        </div>
      </div>
      <div className="nb-root" data-testid="r4-home-card" data-hero={hero.kind}>
        {/* NEW COPY: one prompt button; its words are the approved page's. The line under it names the event. */}
        {askRow && (
          <section style={CARD} data-testid="home-when-prompt">
            <p style={NOTE}>{askRow.name} has no dates coming up.</p>
            <button type="button" style={{ ...BTN, marginTop: 12 }} onClick={() => setAskWhen(true)} data-testid="home-when-open">When is your next one?</button>
          </section>
        )}
        {c.error && <p role="alert" className="nb-why wk-problem" data-testid="r4-home-error">We could not load your events. <button type="button" onClick={c.retry} className="wk-door-word">Try again</button></p>}
        {!viewer && jobs.failed && !c.error && <p role="alert" className="nb-why wk-problem" data-testid="r4-home-jobs-error">Could not load some jobs. <button type="button" onClick={jobs.retry} className="wk-door-word" data-testid="r4-home-jobs-retry">Try again</button></p>}
        {hero.sub && <p className="nb-why wk-say" data-testid="r4-home-sub">{hero.sub}</p>}
        {hero.pct !== undefined && <div className="r4mh-bar" role="img" aria-label={`${hero.pct}% done`} data-testid="stripe-card-bar"><div style={{ width: `${hero.pct}%` }} /></div>}
        {hero.busy && hero.reason && <p className="nb-why wk-say" data-testid="r4-home-reason">{hero.reason}</p>}
        {/* Any Resend error (bell row or hero), named, under the button: visible with the bell closed and after the row has gone. */}
        {!viewer && jobs.resend.error && <p className="nb-why wk-say wk-problem" role="alert" data-testid="r4-home-resend-error">{jobs.resend.error.text}</p>}
        {said && <p className="nb-why wk-say" role="status">{said}</p>}
        {night && sessions.length > 0 && <NightTimeline sessions={sessions} onOpen={() => navigate(P3_PATHS.event(night.seriesId))} person={(p) => nightPerson(p, null)} />}
        {hero.tiles && (
          <div className="nh-tiles" data-cols={hero.tiles.length} data-testid="r4-home-tiles">
            {hero.tiles.map(([num, word]) => <div key={word} className="nh-tile"><span className="nh-num">{num}</span><span className="nh-lab">{word}</span></div>)}
          </div>
        )}
        {events.length > 0 && (
          <>
            <h3 className="wk-head">{D2_COPY.comingUp}</h3>
            <div className="nb-chips" data-testid="r4-home-dates">
              {events.map((r) => <Link key={r.key} to={r.to} className="nb-chip wk-go" data-testid="r4-home-date"><span>{named ? r.day : `${r.day} \u00b7 ${r.name}`}</span></Link>)}
            </div>
          </>
        )}
        {!viewer && hero.kind !== 'add' && <button type="button" className="nb-add" onClick={goNew} data-testid="r4mh-new">{D2_COPY.newEvent}</button>}
        {/* "+ New event" is the dashed box above, so More does not repeat it. */}
        {showMore && (
          <R4HomeMore
            open={moreOpen} onMoreToggle={() => setMoreOpen((o) => !o)}
            drafts={viewer ? null : drafts} events={events} profileLeft={viewer ? 0 : left} onProfile={viewer ? null : () => navigate(PROFILE_WIZARD_PATH)}
            onDelete={setAsking} onNew={null} onAllDrafts={() => navigate(`${P3_PATHS.events}?show=drafts`)}
          />
        )}
        {/* Rule 12: below the hero, outside More; hidden only while "N answers left" is on screen (More open). */}
        <DetailsRow page={page} answersShown={showMore && moreOpen && !viewer && left > 0} />
        {waiting && <div className="r4mh-waiting">{waiting}</div>}
        {askWhen && askRow && <WhenSheet scene={homeSceneOf()} onClose={() => setAskWhen(false)} />}
      </div>
      {(main || other) && <div className="evs-foot"><div className={main && other ? 'evs-btns' : 'evs-btns wk-one'}>{other}{main}</div></div>}
      {asking && <DeleteDraftSheet id={asking.seriesId} name={asking.name} onClose={() => setAsking(null)} onDeleted={() => { setGone((g) => new Set(g).add(asking.seriesId)); setAsking(null); }} />}
    </div>
  );
}
