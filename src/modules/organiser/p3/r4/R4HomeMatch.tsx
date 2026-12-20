import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { shortDate } from '@/modules/organiser/home/homeView';
import { useProfileProgress, PROFILE_WIZARD_PATH } from '@/modules/organiser/shared/profileProgress';
import { dayWord } from '../model';
import { fetchDoorNight } from '../dash/pastNights';
import { captionOf, nightLinkOf, shareText } from '../dash/shareLinks';
import { useP3Home } from '../data/useP3Data';
import { useP3RefLink } from '../data/useP3RefLink';
import { organiserOfSeries, useStripe } from '../tickets/data';
import { P3_TICKET_PATHS } from '../tickets/paths';
import { P3_PATHS } from '../shell/paths';
import { canSetUpPayouts, stripeStateOf } from '../../tickets/ticketModel';
import type { EventChoice } from './EventChoice';
import { r4EventsOf } from './r4EventsModel';
import { r4HomeV2Of, V2_COPY, type V2Last, type V2Night } from './r4HomeV2Model';
import { r4StripeCardOf } from './r4StripeCardModel';
import { DeleteDraftSheet } from './DeleteDraftSheet';
import { draftsOf, type V2Draft } from './r4HomeV2Model';
import { KitLoading, KitScreen, StateBlock } from '../../ui/StateKit';
import { R4_BELL_OPEN } from './R4HomeBell';
import { jobHeroOf, type R4Jobs } from './useR4Jobs';
import './r4HomeMatch.css';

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
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Organiser Home, flag organiserMatchHome (needs organiserHomeV2): the frozen mockup's card, lists and tile. Same model and handlers as R4HomeV2. */
/** `waiting`: the old inline list, given only when the Design 2 bell is not drawn (then there is no "N more jobs" link). */
export function R4HomeMatch({ c, last, clock, jobs, waiting = null }: { c: EventChoice; last: V2Last | null; clock: 'before' | 'night' | 'after'; jobs: R4Jobs; waiting?: ReactNode }) {
  const navigate = useNavigate();
  const [said, setSaid] = useState<string | null>(null);
  const [asking, setAsking] = useState<V2Draft | null>(null);
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const { today, page } = c;
  const rows = gone.size ? c.rows.filter((r) => !gone.has(r.id)) : c.rows;
  const orgId = page?.id ?? null;
  const home = useP3Home();
  const refLink = useP3RefLink(orgId);
  const stripe = useStripe(orgId ?? undefined);
  const sales = stripe.query.isSuccess ? (stripeStateOf(stripe.query.data) === 'connected' ? 'on' : 'off') : 'unknown';
  const canPayouts = canSetUpPayouts(page?.role ?? null);
  const progress = useProfileProgress(orgId);
  const nights0 = rows.flatMap((r) => {
    const raw = organiserOfSeries(home.data, r.id)?.series.next_dates;
    const dates = raw
      ? raw.map((d) => ({ occ: d.occurrence_id as string | null, date: d.occurrence_date as string, cancelled: d.lifecycle_status === 'cancelled' }))
      : r.next ? [{ occ: null, date: r.next.date, cancelled: r.next.status === 'cancelled' }] : [];
    return dates.filter((d) => !d.cancelled && d.date >= today).map((d) => ({ r, ...d }));
  }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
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
  const m = r4HomeV2Of({ clock, today, nights, last, sales, canPayouts, orgId, hadPast: r4EventsOf(rows, today).past.length > 0 });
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

  // The card: one of the Stripe set-up cards, the draft card, or the V2 face re-worded for the mockup.
  const st = r4StripeCardOf({ flagOn: flags.stripeNudgeV2, role: page?.role ?? null, loaded: stripe.query.isSuccess, hasNight: true, row: stripe.query.data });
  const stripeRow = (stripe.query.data ?? {}) as { details_submitted?: unknown };
  const faceOk = (m.face === 'selling' || m.face === 'saleoff') && !focusNight?.draft;
  // Connected but payouts off: r4StripeCardOf only says so behind organiserGuardsB, so this screen builds that card itself.
  const payoutsOff = faceOk && flags.stripeNudgeV2 && canPayouts && stripe.query.isSuccess && stripeStateOf(stripe.query.data) === 'connected' && (stripe.query.data as { payouts_enabled?: unknown } | null)?.payouts_enabled === false;
  const stripeCard = faceOk && st && (st.kind !== 'more' || flags.organiserTicketing) && st.kind !== 'not_started' ? st : payoutsOff ? ({ kind: 'more', title: '', body: null, pct: null, button: '' } as const) : null;
  const needsMore = stripeCard?.kind === 'more' && stripeRow.details_submitted !== true;
  const draftRow = m.card.seriesId && focusNight?.draft ? rows.find((r) => r.id === m.card.seriesId) ?? null : null;
  const kickerWhen = focusNight ? (focusNight.date === today ? 'Tonight' : shortDate(focusNight.date, today)) : '';
  let card: { kicker: string | null; kickerMuted?: boolean; title: string; sub: string | null; stripePct?: number; button: { label: string; testKind: string; disabled: boolean; go: () => void }; ghost?: { label: string; go: () => void } };
  const goStripe = () => navigate(P3_TICKET_PATHS.getPaid(orgId));
  if (stripeCard) {
    const k = stripeCard.kind === 'half' ? null : stripeCard.kind === 'waiting' ? ST.check : needsMore ? ST.more : ST.pay;
    card = { kicker: null, title: k ? k.title : stripeCard.title, sub: k ? k.sub : null, stripePct: stripeCard.pct ?? undefined, button: { label: k ? k.button : ST.half.button, testKind: 'payouts', disabled: false, go: goStripe } };
  } else if (draftRow && focusNight) {
    const noCover = !draftRow.cover;
    card = {
      kicker: `${kickerWhen} · ${focusNight.name}`, title: 'Put it live to sell tickets', sub: noCover ? 'Add a cover photo first.' : 'Dancers can\u2019t see it yet.',
      button: { label: noCover ? 'Add a cover photo' : 'Put it live', testKind: 'live', disabled: false, go: () => navigate(noCover ? P3_PATHS.eventDetails(focusNight.seriesId) : P3_PATHS.event(focusNight.seriesId)) },
    };
  } else if (m.face === 'tonight') {
    const inn = focusDoor?.inCount;
    card = {
      kicker: m.card.kicker, title: 'Scan tickets at the door', sub: focusDoor && typeof inn === 'number' ? `${inn} of ${focusDoor.totalCount} are in.` : m.card.sub,
      button: { label: b.label, testKind: b.kind, disabled: b.disabled, go: () => { if (m.card.seriesId) navigate(P3_PATHS.eventDoor(m.card.seriesId)); } },
      ghost: m.card.seriesId && !b.disabled ? { label: 'See who is in', go: () => navigate(P3_PATHS.eventDoor(m.card.seriesId as string)) } : undefined,
    };
  } else if (m.face === 'after') {
    const came = m.card.big === null ? null : `${m.card.big} came in.`;
    card = {
      kicker: m.card.kicker, kickerMuted: true, title: 'Send the next one to your group chats', sub: [came, m.card.sub].filter(Boolean).join(' ') || null,
      button: { label: b.kind === 'share' ? 'Share your next event' : 'Add your next event', testKind: b.kind, disabled: b.disabled, go: () => (b.kind === 'share' ? void doShare(focusNight ?? undefined) : navigate(P3_PATHS.createFor(orgId))) },
    };
  } else if (m.face === 'saleoff') {
    card = { kicker: null, title: m.card.title ?? '', sub: 'People can\u2019t buy tickets for your events yet.', button: { label: b.label, testKind: b.kind, disabled: false, go: goStripe } };
  } else if (m.face === 'none') {
    card = { kicker: null, title: m.card.title ?? '', sub: m.card.sub, button: { label: b.label === 'Add a night' ? 'Add an event' : b.label, testKind: b.kind, disabled: false, go: () => navigate(P3_PATHS.createFor(orgId)) } };
  } else {
    card = {
      kicker: null, title: 'Send it to your group chats', sub: m.card.big === null ? null : `${plural(Number(m.card.big), 'ticket', 'tickets')} sold so far.`,
      button: { label: 'Share this event', testKind: b.kind, disabled: b.disabled, go: () => void doShare(focusNight ?? undefined) },
    };
  }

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
  // The draft the top card is about is not a row, but it still counts in the total.
  const focusDraftId = draftRow ? draftRow.id : null;
  const draftsAll = draftsOf(focusDraftId ? rows.filter((r) => r.id !== focusDraftId) : rows, draftsHome);
  const drafts = { shown: draftsAll.shown, total: draftsAll.total + (focusDraftId ? 1 : 0) };
  const left = progress.data && !progress.data.publishReady ? progress.data.requiredLeft : 0;
  // Design 2 hero (specs 07-10): the first job, else Welcome, else the next event. Tonight / after / sales off / Stripe / draft keep their card (later job).
  const plain = !stripeCard && !draftRow && m.face !== 'tonight' && m.face !== 'after' && m.face !== 'saleoff';
  const job = plain ? jobs.page[0] ?? null : null;
  const hero = job ? (() => { const h = jobHeroOf(job); return {
    kick: 'Next job', big: h.big, sub: h.sub, label: job.go === 'resend' && jobs.resend.busyId === job.id ? 'Sending\u2026' : h.button, kind: `job-${job.go}`,
    busy: job.go === 'resend' && jobs.resend.busyId !== null,
    go: () => { if (job.go === 'resend') { jobs.resend.run(job.id); return; } const to = jobs.pathOf(job); if (to) navigate(to); },
  }; })()
    : plain && m.face === 'none' && rows.length === 0 ? { kick: 'Welcome', big: 'Add your first event', sub: 'It takes about two minutes.', label: 'Add an event', kind: 'add', busy: false, go: () => navigate(P3_PATHS.createFor(orgId)) }
    : plain && m.face === 'selling' && focusNight ? { kick: `Next event \u00b7 ${shortDay(focusNight.date, focusNight.date)}`, big: focusNight.name, sub: card.sub, label: 'Share this event', kind: card.button.testKind, busy: card.button.disabled, go: card.button.go }
    : null;
  const moreJobs = Math.max(0, jobs.count - 1);
  return (
    <div className="r4mh" data-testid="r4-home" data-face={m.face} data-v2="1" data-mh="1">
      {c.error && <p role="alert" className="r4mh-note" data-testid="r4-home-error">We could not load your events. <button type="button" onClick={c.retry} className="r4mh-link">Try again</button></p>}
      {hero ? (
        <section className="r4d2" data-testid="r4-home-card" data-hero={hero.kind}>
          <span className="r4d2-kick" data-testid="r4-home-kicker">{hero.kick}</span>
          <b className="r4d2-big" data-testid="r4-home-title">{hero.big}</b>
          {hero.sub && <span className="r4d2-sub" data-testid="r4-home-sub">{hero.sub}</span>}
          <button type="button" className="r4d2-main" onClick={hero.go} disabled={hero.busy} data-testid="r4-home-primary" data-kind={hero.kind}>{hero.label}</button>
          {job && job.go === 'resend' && jobs.resend.error?.id === job.id && <span className="r4d2-said" role="alert" data-testid="r4-home-resend-error">{jobs.resend.error.text}</span>}
          {job && moreJobs > 0 && !waiting && <button type="button" className="r4d2-more" onClick={() => window.dispatchEvent(new Event(R4_BELL_OPEN))} data-testid="r4-home-more-jobs"><b>{moreJobs} more {moreJobs === 1 ? 'job' : 'jobs'}</b> under the bell &rsaquo;</button>}
          {!job && hero.kind !== 'add' && <Link to={P3_PATHS.events} className="r4d2-more" data-testid="r4-home-all-events"><b>All events</b> &rsaquo;</Link>}
          {said && <span className="r4d2-said" role="status">{said}</span>}
        </section>
      ) : (<>
      <h1 className="r4mh-h1">Home</h1>
      <section className="r4mh-card" data-testid="r4-home-card">
        {card.kicker && <span className={card.kickerMuted ? 'r4mh-kick r4mh-kick-mute' : 'r4mh-kick'} data-testid="r4-home-kicker">{card.kicker}</span>}
        <b className="r4mh-title" data-testid="r4-home-title">{card.title}</b>
        {card.sub && <span className="r4mh-sub" data-testid="r4-home-sub">{card.sub}</span>}
        {card.stripePct !== undefined && <div className="r4mh-bar" role="img" aria-label={`${card.stripePct}% done`} data-testid="stripe-card-bar"><div style={{ width: `${card.stripePct}%` }} /></div>}
        <button type="button" className="r4mh-main" onClick={card.button.go} disabled={card.button.disabled} data-testid="r4-home-primary" data-kind={card.button.testKind}>{card.button.label}</button>
        {card.ghost && <button type="button" className="r4mh-ghost" onClick={card.ghost.go} data-testid="r4-home-ghost">{card.ghost.label}</button>}
        {b.reason && !stripeCard && !draftRow && <span className="r4mh-sub" data-testid="r4-home-reason">{b.reason}</span>}
        {said && <span className="r4mh-sub" role="status">{said}</span>}
      </section>
      </>)}
      {drafts.total > 0 && (
        <section aria-label="Drafts" data-testid="r4-drafts">
          <b className="r4mh-label">Drafts</b>
          <div className="r4mh-list" data-testid="r4-drafts-box">
            {drafts.shown.map((x) => (
              <div key={x.seriesId} className="r4mh-row" data-testid="r4-draft-row">
                <Link to={P3_PATHS.event(x.seriesId)} className="r4mh-open">
                  <b className="r4mh-name">{x.name || 'Untitled event'}</b>
                  <span className="r4mh-meta">Not live yet{x.date ? <> &middot; {shortDay(x.date, x.date)}</> : null}</span>
                </Link>
                {x.owner === true && <button type="button" className="r4mh-del" aria-label={`Delete draft ${x.name || 'Untitled event'}`} onClick={() => setAsking(x)} data-testid="r4-delete-draft">Delete</button>}
              </div>
            ))}
          </div>
          {drafts.shown.some((x) => x.owner === false) && <p className="r4mh-note-d" data-testid="r4-drafts-note">Only the owner can delete a draft.</p>}
          {drafts.total > 3 && <button type="button" className="r4mh-all" onClick={() => navigate(`${P3_PATHS.events}?show=drafts`)} data-testid="r4-drafts-all">See all drafts ({drafts.total})</button>}
        </section>
      )}
      {asking && <DeleteDraftSheet id={asking.seriesId} name={asking.name} onClose={() => setAsking(null)} onDeleted={() => { setGone((g) => new Set(g).add(asking.seriesId)); setAsking(null); }} />}
      <b className="r4mh-label" id="r4mh-list-h">Next 3 events</b>
      {m.rows.length === 0 ? (
        <p className="r4mh-note" data-testid="r4v2-empty">{m.empty === V2_COPY.empty || m.empty === null ? 'No events yet.' : 'No events coming up.'}</p>
      ) : (
        <div className="r4mh-list" data-testid="r4v2-list" aria-labelledby="r4mh-list-h">
          {m.rows.map((r) => {
            const n = nights.find((x) => x.seriesId === r.seriesId && x.date === r.date);
            return (
              <div key={r.key} className="r4mh-row" data-testid="r4v2-row">
                <Link to={P3_PATHS.event(r.seriesId)} className="r4mh-open">
                  <b className="r4mh-name">{r.name}</b>
                  <span className="r4mh-meta">{shortDay(r.date, r.day)}{r.tag ? <> &middot; <span className="r4mh-tag">{r.tag}</span></> : r.sold ? <> &middot; {r.sold}</> : null}</span>
                </Link>
                <button type="button" className="r4mh-share" disabled={!n?.link} onClick={() => void doShare(n)} data-testid="r4mh-share" aria-label={`Share ${r.name}`}>Share</button>
              </div>
            );
          })}
        </div>
      )}
      {waiting && <div className="r4mh-waiting">{waiting}</div>}
      {left > 0 && (
        <Link to={PROFILE_WIZARD_PATH} className="r4mh-tile" data-testid="r4mh-profile-tile">
          <b className="r4mh-tile-n">{left}</b>
          <span className="r4mh-tile-l">{left === 1 ? 'answer left' : 'answers left'}</span>
          <span className="r4mh-tile-go">Finish your profile &rsaquo;</span>
        </Link>
      )}
      <button type="button" className="r4mh-new" onClick={() => navigate(P3_PATHS.createFor(orgId))} data-testid="r4mh-new">+ New event</button>
    </div>
  );
}
