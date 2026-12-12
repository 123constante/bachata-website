import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { eventLock } from '../../shared/eventState';
import { WorkspaceGate } from '../screens/EventPage';
import { useManagedTypes, useSeriesTypes, useStartOnboarding, useStripe, useSummary, useP3Home } from '../tickets/data';
import { P3_PATHS } from '../shell/paths';
import { fetchManagedTypes, setEarlyBird, setTicketStatus, ticketKeys } from '../../tickets/ticketsApi';
import { PAYOUTS_ASK_OWNER, STRIPE_WAITING_REASON, canSetUpPayouts, isoToLondonInput, londonInputToIso, reasonMessage, type TicketType } from '../../tickets/ticketModel';
import {
  EARLY_COUNT_LABEL, EARLY_PRICE_LABEL, earlyCommand, earlyFormOf, earlyInvalid, earlyNote, earlyReasonMessage,
  type EarlyForm, type ManagedType, type PriceStep,
} from '../../tickets/priceSteps';
import { penceOf } from '../../tickets/ticketModel';
import { flags } from '@/lib/featureFlags';
import { V2 } from '../v2/copy';
import { useTicketDraft } from '../v2/useTicketDraft';
import { EarlyBirds, type Bird } from '../v2/EarlyBirds';
import { dayOf, perDateRows, type ListDate } from './ticketListModel';
import type { NightSold } from '../../tickets/ticketsApi';
import { londonTodayKey } from '@/lib/londonDate';
import { causeOf, closeHalfMade, formOfType, halfMadeIdOf, sameInstantOrNull, sameSoldShape, savedLine, writeTicket, type Out, type TicketForm } from '../v2/TicketSheetV2';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useGatedCopy } from '../onboarding/gate';
import { GATE_LATE } from '../tickets/gateCopy';
import './ticketList.css';

// Promo codes ride in their own chunk (same as the v1 Tickets sheet): nothing added to the editor's first load.
const loadPromo = () => lazyWithRetry(() => import('../tickets/promo/PromoSection'));
/** Promo chunk failed to load: a plain retry line inside t-promo; the rest of the editor (typed input, Save) is untouched. */
export const PROMO_LOAD_FAILED = 'Promo codes did not load. Tap to try again.';
type PromoCmp = ReturnType<typeof loadPromo>;
/** Owns the lazy component: React.lazy caches a rejection for good, so a retry builds a fresh one. */
class PromoBoundary extends Component<{ render: (C: PromoCmp) => ReactNode }, { failed: boolean; key: number; C: PromoCmp }> {
  state = { failed: false, key: 0, C: loadPromo() };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) {
      return <button type="button" className="tix3-err tix3-retry" data-testid="promo-retry" onClick={() => this.setState((s) => ({ failed: false, key: s.key + 1, C: loadPromo() }))}>{PROMO_LOAD_FAILED}</button>;
    }
    return <div key={this.state.key}>{this.props.render(this.state.C)}</div>;
  }
}

const T = V2.ticketSheet;
/** Field-level errors and restored-draft banner wording (editor-only; v2/copy.ts is untouched). */
export const NAME_NEEDED = 'Give the ticket a name.';
export const PRICE_NEEDED = 'Enter a price like 8 or 8.50, or switch on Free.';
export const RESTORED_WARN = 'We kept what you typed. Check your list before saving again.';
export const OFFLINE_KEPT = 'No signal. Your text is kept. Tap Save again.';
// editor-only wording (the sheet's strings say Done / Cheaper first tickets, which this page does not have)
const EDITOR_SHAPE_CHANGED = 'The sales count changed while you were editing. Check the price, then tap Save ticket again.';
const EDITOR_EARLY_OFF_FIRST = 'Free tickets cannot have a cheaper early price. Turn Free off, or turn Cheaper early tickets off, then save.';

/** Payments card wording (editor-only; the v2 sheet copy is untouched). */
const PAY_TITLE_CONNECT = 'Connect payments to sell this';
const PAY_LINE_CONNECT = 'Takes about 5 minutes. Your ticket is saved meanwhile.';
const PAY_BUTTON = 'Connect payments';
const PAY_TITLE_FINISH = 'Finish connecting payments';
export const PAY_BLOCK_LIVE = 'Connect payments first, then save this ticket.';
const PAY_TITLE_WAITING = 'Stripe is checking your details';
export const PAY_TITLE_ASK_OWNER = 'Ask the owner to connect payments';
export const PAY_LINE_ASK_OWNER_LIVE = 'Then you can sell this ticket. It takes them about 5 minutes.';
const PAY_BUTTON_SEND = 'Send them a message';
const PAY_COPIED = 'Message copied';
const PAY_LINE_OFF = 'Payments are not available right now.';
const PAY_SAVED_HOLD = 'Saved as Not on sale';
const PAY_NOTICE_HOLD = 'Saved. Not on sale until payments are connected.';

/** Sale dates wording (editor-only). */
const SD_TITLE = 'Add sale dates';
const SD_OFF_LINE = 'Off \u00b7 opens now, closes at the event';
const SD_OWNER_ONLY = 'The owner sets sale dates.';
const SD_CLOSE_BEFORE_OPEN = 'Sales close must be after sales open.';
const SD_CLOSE_PAST = 'Sales close is in the past.';
const SD_BAD_DATE = 'Pick a date and time.';
/** The collapsed row's second line, from the dates as typed (ISO or null). */
const saleDatesLine = (open: string | null, close: string | null, now = Date.now()): string => {
  if (close && Date.parse(close) < now) return `Sales closed ${dayOf(close)}`;
  if (open && close) return `${dayOf(open)} to ${dayOf(close)}`;
  if (open) return `Opens ${dayOf(open)}`;
  if (close) return `Closes ${dayOf(close)}`;
  return SD_OFF_LINE;
};

export interface EditorFormProps {
  /** the person's role on this organiser page (owner may connect payments) */
  role?: string | null;
  /** the organiser's name when already known (admin banner); absent = fallback wording */
  organiserName?: string | null;
  organiserId: string;
  seriesId: string;
  seriesName: string;
  seriesLive: boolean;
  oneOff: boolean;
  /** null = a new ticket */
  type: TicketType | null;
  basePence: number;
  steps: readonly PriceStep[];
  managed?: ManagedType;
  sold: number;
  soldMax: number;
  soldKnown: boolean;
  /** the series' dates (newest 100) for the per-date stock list */
  dates?: readonly ListDate[];
  /** per-night sold counts of THIS ticket; undefined = summary failed or not loaded */
  nights?: readonly NightSold[];
  /** the summary is still loading */
  nightsLoading?: boolean;
  /** the whole event is over: read-only */
  readOnly: boolean;
  /** why it is read-only (eventLock wording) */
  lockText?: string;
  onBack: (notice?: string) => void;
  /** NEW ticket only: the save refs, owned by the page so they outlive the load-error screen (P394). Absent = the form's own. */
  carry?: Carry;
}

/** A new row made (halfMade) or saved (savedId, savedDraft) by an earlier failed save, for ONE series and ONE ticket. */
// running: the new-ticket save still in flight (a form mounted during it starts busy); err: the last error text the form set
// finished: set when the save succeeded (a form that waited on it goes back with this notice)
type Carry = {
  halfMade: { current: string | null }; savedId: { current: string | null }; savedDraft: { current: boolean };
  running: { current: Promise<void> | null }; err: { current: string }; finished: { current: { notice?: string } | null };
  /** when it was made or its last save ended: the 30 minutes count from here */
  usedAt: { current: number };
};
const freshCarry = (): Carry => ({ halfMade: { current: null }, savedId: { current: null }, savedDraft: { current: false }, running: { current: null }, err: { current: '' }, finished: { current: null }, usedAt: { current: Date.now() } });
/** P401: the carries outlive the editor page itself (leaving the page unmounts it), keyed `seriesId|ticketId or new`.
 *  One map per query client: the app has one; each test render that makes its own client starts empty. */
const carryStores = new WeakMap<QueryClient, Map<string, Carry>>();
const carryStore = (qc: QueryClient) => {
  let m = carryStores.get(qc);
  if (!m) { m = new Map(); carryStores.set(qc, m); }
  return m;
};
const CARRY_TTL_MS = 30 * 60 * 1000;
/** One lookup per visit of the page. An entry from an earlier visit keeps its row and its running save, but never its
 *  saved id: a reopened page always writes the typed ticket. An idle entry older than 30 minutes is replaced. */
function carryOf(qc: QueryClient, key: string): Carry {
  const store = carryStore(qc);
  const hit = store.get(key);
  if (hit && (hit.running.current || Date.now() - hit.usedAt.current < CARRY_TTL_MS)) {
    hit.savedId.current = null;
    hit.savedDraft.current = false;
    return hit;
  }
  const carry = freshCarry();
  store.set(key, carry);
  return carry;
}
/** A saved ticket needs no carry: the next visit starts fresh. */
const dropCarry = (qc: QueryClient, c: Carry | undefined) => { const m = carryStore(qc); for (const [k, v] of m) if (v === c) m.delete(k); };
/** P398: keep the form's error text on the carry (module level: the form never writes into its own props). */
const keepErr = (c: Carry | undefined, text: string) => { if (c) c.err.current = text; };
/** Runs one save job; with a carry, its promise is held there while it runs, so a form mounted meanwhile waits on it. */
function runCarried(c: Carry | undefined, job: () => Promise<void>, settled: () => void): Promise<void> {
  const task: Promise<void> = (async () => {
    try { await job(); } finally {
      settled();
      if (c && c.running.current === task) c.running.current = null;
      if (c) c.usedAt.current = Date.now();
    }
  })();
  if (c) c.running.current = task;
  return task;
}

/** Page chrome shared by every state of the editor. */
function EditorShell({ title, sub, backTo, banner, children }: { title: string; sub: string; backTo: string; banner?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="tix3" data-testid="tix3-editor">
      {banner}
      <div className="tix3-top">
        <Link to={backTo} className="tix3-back" data-testid="tix3-back">&larr; Tickets</Link>
        <h1 className="tix3-title" data-testid="tix3-title">{title}</h1>
        <div className="tix3-sub" data-testid="tix3-sub">{sub}</div>
      </div>
      <div className="tix3-body">{children}</div>
    </div>
  );
}

/** Shown to an admin who holds no seat on this organiser: a heads-up only. Never blocks anything. */
function AdminBanner({ name }: { name?: string | null }) {
  return <div className="tix3-admin" role="note" data-testid="tix3-admin-banner">Editing as admin for {name || 'this organiser'}</div>;
}

/** The editor form: the sheet's logic (writeTicket, validation order, error words, failure handling) on one page. */
/** Stock per date: read-only list for a series-wide ticket on a recurring event. */
function PerDate({ type, dates, nights, loading }: { type: TicketType; dates: readonly ListDate[]; nights?: readonly NightSold[]; loading: boolean }) {
  const [shown, setShown] = useState(12);
  const today = londonTodayKey();
  const pd = perDateRows(type, nights, dates, today);
  return (
    <section className="tix3-pd" data-testid="t-pd">
      <h2 className="tix3-pd-h">Stock per date</h2>
      <p className="tix3-hint">Each date has its own {type.capacity} tickets.</p>
      {loading ? <div className="tix3-card tix3-skel" data-testid="t-pd-loading" aria-busy="true" /> : pd.rows.length === 0 ? (
        <p className="tix3-hint" data-testid="t-pd-empty">No dates coming up. Add dates on the event page.</p>
      ) : (
        <ul aria-label="Stock per date">
          {pd.rows.slice(0, shown).map((r) => (
            <li key={r.id} className="tix3-card" data-testid={`t-pd-row-${r.id}`}>
              <b className="tix3-name">{r.label} <span className={`tix3-pill tix3-pill-${r.word.replace(/\s/g, '-').toLowerCase()}`}>{r.word}</span></b>
              <span className="tix3-detail">{r.line}</span>
            </li>
          ))}
        </ul>
      )}
      {!loading && pd.rows.length > shown ? <button type="button" className="tix3-pd-more" data-testid="t-pd-more" onClick={() => setShown((n) => n + 12)}>Show 12 more dates</button> : null}
      {pd.past > 0 ? <p className="tix3-hint" data-testid="t-pd-past">{pd.past} past date{pd.past === 1 ? '' : 's'} not shown.</p> : null}
      {pd.capped ? <p className="tix3-hint" data-testid="t-pd-capped">Showing the newest 100 dates.</p> : null}
    </section>
  );
}

export function TicketEditorForm(p: EditorFormProps) {
  const qc = useQueryClient();
  const here = useLocation().pathname;
  const stripe = useStripe(p.organiserId);
  const onboard = useStartOnboarding(p.organiserId, undefined, here);
  const isNew = !p.type;
  const first = p.type ? formOfType(p.type, p.steps, p.basePence, p.sold > 0) : { name: '', free: false, price: '', qty: 50, birds: [] as Bird[] };
  const startJson = JSON.stringify({ name: first.name, free: first.free, price: first.price, qty: String(first.qty), birds: first.birds });
  const baseKey = JSON.stringify([p.type?.name ?? null, p.type?.capacity ?? null, p.type?.pricePence ?? null, p.basePence, p.steps.length, p.sold > 0]);
  const draft = useTicketDraft(p.seriesId, p.type?.id ?? null, baseKey, startJson);
  const d0 = draft.restored;
  const [name, setName] = useState(d0 ? d0.name : first.name);
  const [free, setFree] = useState(d0 ? d0.free : first.free);
  const [price, setPrice] = useState(d0 ? d0.price : first.price);
  const [qty, setQty] = useState(d0 ? d0.qty : String(first.qty));
  const [birds, setBirds] = useState<Bird[]>(d0 ? (d0.birds as Bird[]) : first.birds);
  const [early, setEarlyForm] = useState<EarlyForm>(() => (d0?.early ? (d0.early as EarlyForm) : earlyFormOf(p.managed)));
  const storedOpen = p.type ? isoToLondonInput(p.type.salesOpenAt) : '';
  const storedClose = p.type ? isoToLondonInput(p.type.salesCloseAt) : '';
  const [opensAt, setOpensAt] = useState(d0?.opensAt ?? storedOpen);
  const [closesAt, setClosesAt] = useState(d0?.closesAt ?? storedClose);
  const [sdOpen, setSdOpen] = useState(!!(d0?.opensAt ?? storedOpen) || !!(d0?.closesAt ?? storedClose));
  const [dateErr, setDateErr] = useState<{ open?: string; close?: string }>({});
  const [fieldErr, setFieldErr] = useState<{ name?: string; price?: string }>({});
  const scrollBad = useRef(false);
  // restored draft on a NEW ticket: fixed at mount (a banner)
  const [restoredBanner] = useState(() => isNew && d0 !== null);
  useEffect(() => {
    if (!scrollBad.current) return;
    scrollBad.current = false;
    const el = document.querySelector('.tix3-row.bad');
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center' });
  }, [fieldErr]);
  const owner = canSetUpPayouts(p.role);
  const admin = useIsAdmin();
  const showAdmin = admin.isAdmin && !p.role && !admin.isPending;
  const [err, setErrState] = useState(p.carry?.err.current ?? '');
  // P398: every error text is also kept on the carry, so a form mounted after the error shell can show it
  const setErr = (text: string) => { keepErr(p.carry, text); setErrState(text); };
  // a form mounted while the carried save still runs starts busy, and shows that save's outcome when it settles
  const [busy, setBusy] = useState(() => !!p.carry?.running.current);
  const inFlight = useRef(false);
  // P401: a save that ends after its form left the page never moves the organiser
  const mounted = useRef(true);
  const gated = useGatedCopy();
  // null from the gate = its sheet answers; off screen there is no sheet, so the kept error says what to do
  const gatedWords = (e: unknown, words: string) => gated(e, () => words) ?? (mounted.current ? '' : GATE_LATE);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const c = p.carry;
    const waiting = c?.running.current;
    // the save succeeded while no form was on screen (a load-error screen was up): go back now, never a second Save
    if (!c || !waiting) { setBusy(false); if (c?.finished.current) p.onBack(c.finished.current.notice); return; }
    let live = true;
    // the waiting form goes back when the save it waited on succeeded (once, only while still on screen)
    const done = () => { if (live) { setBusy(false); setErrState(c.err.current); if (c.finished.current) p.onBack(c.finished.current.notice); } };
    void waiting.then(done, done);
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the page's carried refs when given (a new ticket: they survive the load-error screen), else the form's own
  const ownSavedId = useRef<string | null>(null);
  const savedId = p.carry?.savedId ?? ownSavedId;
  const [promoNote, setPromoNote] = useState<string | null>(null);
  const [promoAlert, setPromoAlert] = useState<string | null>(null);
  const ownSavedDraft = useRef(false);
  const savedDraft = p.carry?.savedDraft ?? ownSavedDraft;
  // a new ticket row that could not be closed after a failed save; the next Save closes it first
  const ownHalfMade = useRef<string | null>(null);
  const halfMade = p.carry?.halfMade ?? ownHalfMade;
  const formSoldShape = useRef(typeof d0?.sold === 'boolean' ? d0.sold : p.sold > 0);
  const earlyShown = flags.ticketEarlyBird && !free && birds.length === 0;
  const earlyOn = earlyShown && early.on;
  const off = busy || p.readOnly;
  const paid = !free && (penceOf(price) > 0 || (earlyOn && penceOf(early.price) > 0));
  // unknown Stripe (pending or failed read) shows nothing and holds nothing: the server still refuses a paid on-sale
  const payCard = !p.readOnly && paid && stripe.state !== null && stripe.state !== 'connected';
  // NOT live: a new ticket is saved as Not on sale and goes on sale with the event. LIVE: nothing ever publishes it later, so Save is blocked.
  const holdNew = payCard && isNew && !p.seriesLive;
  const blockLive = payCard && isNew && p.seriesLive;
  // team member, new ticket, live event, payments off: they cannot connect, so Save would only refuse. Ask the owner instead.
  // switched off / Stripe checking: the owner has nothing to connect, so those cards keep their own copy. Save stays hidden for a non-owner either way.
  const hideSave = flags.organiserTeamGuardsA && !!blockLive && !owner;
  const askOwner = hideSave && !onboard.switchedOff && stripe.state !== 'waiting';
  const [shareNote, setShareNote] = useState('');
  const sendToOwner = async () => {
    setShareNote('');
    const text = `Can you connect payments, so we can sell tickets for ${p.seriesName || 'our event'}?`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') { await navigator.share({ text }); return; }
    } catch (e) {
      if ((e as { name?: string } | null)?.name === 'AbortError') return; // cancelling the share sheet shows nothing
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareNote(PAY_COPIED);
    } catch { setShareNote(text); } // no share, no clipboard: show the words so they can be copied by hand
  };
  const setEarly = (x: Partial<EarlyForm>) => { setErr(''); setEarlyForm({ ...early, ...x }); };
  const keep = (n: Partial<{ free: boolean; price: string; birds: Bird[]; sold: boolean }> = {}) => {
    // dates are stored only once touched (an untouched form stores nothing)
    const dates = owner && (opensAt !== storedOpen || closesAt !== storedClose) ? { opensAt, closesAt } : {};
    draft.save({ name, free, price, qty, birds, early: early.on ? early : undefined, sold: formSoldShape.current, ...dates, ...n });
  };
  // keep the typed form on the phone while typing (an untouched form stores nothing)
  // draft.save changes with the row fingerprint (sales arriving): re-save so a typed draft follows the new base
  useEffect(() => { if (!p.readOnly) keep(); }, [name, free, price, qty, birds, early, opensAt, closesAt, draft.save]); // eslint-disable-line react-hooks/exhaustive-deps
  // the sold count can arrive after the page opened: re-derive an UNTOUCHED form from it, never a typed one
  const soldWas = useRef(p.sold > 0);
  useEffect(() => {
    const now = p.sold > 0;
    const was = soldWas.current;
    if (now === was) return;
    soldWas.current = now;
    if (!p.type) return;
    if (sameSoldShape(p.type, p.steps, p.basePence)) { formSoldShape.current = now; return; }
    const o = formOfType(p.type, p.steps, p.basePence, was);
    if (JSON.stringify({ name, free, price, qty, birds }) !== JSON.stringify({ name: o.name, free: o.free, price: o.price, qty: String(o.qty), birds: o.birds })) return;
    const f = formOfType(p.type, p.steps, p.basePence, now);
    formSoldShape.current = now;
    setName(f.name); setFree(f.free); setPrice(f.price); setQty(String(f.qty)); setBirds(f.birds);
  }, [p.sold]); // eslint-disable-line react-hooks/exhaustive-deps
  const typed = (fn: () => void) => { fn(); setErr(''); };
  const refresh = () => { void qc.invalidateQueries({ queryKey: ticketKeys.all }); };

  const run = async (job: () => Promise<void>) => {
    // the carried save of an earlier mount still runs: never start a second one
    if (inFlight.current || p.carry?.running.current) return;
    inFlight.current = true; setBusy(true); setErr('');
    if (p.carry) p.carry.finished.current = null;
    await runCarried(p.carry, job, () => { inFlight.current = false; setBusy(false); });
  };
  const restore = async (back: TicketForm, type: TicketType) => {
    const fresh = await fetchManagedTypes(p.seriesId);
    const row = fresh.types.find((m) => m.id === type.id);
    const r = await writeTicket({ organiserId: p.organiserId, seriesId: p.seriesId, seriesLive: p.seriesLive, type, basePence: row?.basePricePence ?? 0, steps: row?.steps ?? [], form: back, sold: p.sold, force: true });
    if ('error' in r) throw new Error(r.error);
  };
  const fail = (text: string) => { setErr(text); refresh(); };

  const save = () => run(async () => {
    const f: TicketForm = { name, free, price, qty: Math.round(Number(qty)), birds };
    if (!isNew && !p.soldKnown) { setErr(T.notSaved); return; }
    const shapeMismatch = !!p.type && formSoldShape.current !== p.sold > 0 && !sameSoldShape(p.type, p.steps, p.basePence);
    if (p.type && shapeMismatch) {
      const g = formOfType(p.type, p.steps, p.basePence, p.sold > 0);
      formSoldShape.current = p.sold > 0;
      setFree(g.free); setPrice(g.price); setBirds(g.birds);
      keep({ free: g.free, price: g.price, birds: g.birds, sold: p.sold > 0 });
      setErr(EDITOR_SHAPE_CHANGED);
      return;
    }

    if (!Number.isFinite(f.qty) || f.qty < 0) { setErr(T.qtyBad); return; }
    if (f.qty < p.soldMax) { setErr(T.qtyLow(p.soldMax)); return; }
    const back = p.type ? formOfType(p.type, p.steps, p.basePence, p.sold > 0) : null;
    const earlyBad = earlyShown ? earlyInvalid(early) : null;
    if (earlyBad) { setErr(earlyReasonMessage(earlyBad)); return; }
    if (flags.ticketEarlyBird && f.free && p.managed?.earlyPricePence != null) { setErr(EDITOR_EARLY_OFF_FIRST); return; }
    if (blockLive && !savedId.current) { setErr(PAY_BLOCK_LIVE); return; }
    // sale dates (owner only): checked before any write, typed input kept
    const openIso = londonInputToIso(opensAt);
    const closeIso = londonInputToIso(closesAt);
    const de: { open?: string; close?: string } = {};
    if (owner) {
      if (opensAt && !openIso) de.open = SD_BAD_DATE;
      if (closesAt && !closeIso) de.close = SD_BAD_DATE;
      if (!de.open && !de.close && openIso && closeIso && Date.parse(closeIso) <= Date.parse(openIso)) de.close = SD_CLOSE_BEFORE_OPEN;
      if (!de.close && closeIso && isNew && Date.parse(closeIso) < Date.now()) de.close = SD_CLOSE_PAST;
    }
    setDateErr(de);
    if (de.open || de.close) { setSdOpen(true); return; }
    // name and price: checked before any write; the message sits under the box, typed input is kept
    const fe: { name?: string; price?: string } = {};
    if (name.trim() === '' && (isNew || name !== p.type?.name)) fe.name = NAME_NEEDED;
    if (!free && (price.trim() === '' || !Number.isFinite(Number(price)) || Number(price) <= 0)) fe.price = PRICE_NEEDED;
    setFieldErr(fe);
    if (fe.name || fe.price) { scrollBad.current = true; return; }
    const sendOpen = owner && opensAt !== storedOpen && !sameInstantOrNull(openIso, p.type?.salesOpenAt ?? null) ? openIso : undefined;
    const sendClose = owner && closesAt !== storedClose && !sameInstantOrNull(closeIso, p.type?.salesCloseAt ?? null) ? closeIso : undefined;
    // a half-made row from an earlier failed save is closed first: nothing new is made while it is still open
    // (only awaited when a row is waiting: an ordinary save must start its write in the same tick)
    if (!savedId.current && halfMade.current && !(await closeHalfMade(halfMade))) { fail(typeof navigator !== 'undefined' && navigator.onLine === false ? OFFLINE_KEPT : T.notSaved); return; }
    // `as Out`, not `: Out`: a declared type narrows to the assigned arms and hides the failure fields from `!out.ok`.
    const out = (savedId.current
      ? { ok: true as const, id: savedId.current, changed: false, ...(savedDraft.current ? { draft: true as const } : {}) }
      : await writeTicket({ organiserId: p.organiserId, seriesId: p.seriesId, seriesLive: p.seriesLive, type: p.type, basePence: p.basePence, steps: p.steps, form: f, sold: p.sold, salesOpenAt: sendOpen, salesCloseAt: sendClose })
        .catch((e: unknown): Out => ({ ok: false, error: gatedWords(causeOf(e), typeof navigator !== 'undefined' && navigator.onLine === false ? OFFLINE_KEPT : T.notSaved), wrote: true, createdId: halfMadeIdOf(e) }))) as Out;
    if (out.ok === false) {
      if (p.type && back && out.wrote === true) { try { await restore(back, p.type); } catch { /* the refresh shows the truth */ } }
      if (!p.type && out.createdId) { halfMade.current = out.createdId; await closeHalfMade(halfMade); }
      if ('reason' in out && out.reason === 'invalid_sales_window') { setSdOpen(true); setDateErr({ close: SD_CLOSE_BEFORE_OPEN }); keepErr(p.carry, T.notSaved); refresh(); return; }
      fail(out.error);
      return;
    }
    const id = out.id;
    const row = earlyShown && id ? (p.managed && p.managed.id === id ? p.managed : ({ id, earlyPricePence: null, earlyCapacity: null } as unknown as ManagedType)) : undefined;
    const cmd = row ? earlyCommand(early, row) : null;
    if (cmd) {
      let refusal: string | null = null;
      try { const e = await setEarlyBird(cmd); if (!e.ok) refusal = earlyReasonMessage(e.reason); } catch (e) { refusal = gatedWords(e, earlyReasonMessage(null)); }
      if (refusal !== null) {
        if (!p.type) { savedId.current = id; savedDraft.current = out.draft === true; }
        fail(refusal);
        return;
      }
    }
    draft.clear();
    dropCarry(qc, p.carry);
    refresh();
    const notice = out.changed || cmd ? (holdNew && out.draft ? PAY_NOTICE_HOLD : savedLine(out)) : undefined;
    if (p.carry) p.carry.finished.current = { notice };
    if (mounted.current) p.onBack(notice);
  });

  const remove = () => run(async () => {
    const t = p.type;
    if (!t || p.sold > 0 || !p.soldKnown) return;
    let r: { ok: boolean; reason?: string | null };
    try { r = await setTicketStatus(t.id, 'closed'); } catch { r = { ok: false, reason: null }; }
    if (!r.ok) { fail(reasonMessage((r.reason ?? null) as never)); return; }
    draft.clear();
    refresh();
    p.onBack(T.removed);
  });

  const removeOff = off || p.sold > 0 || !p.soldKnown;
  const row = (label: string, id: string, input: React.ReactNode, error?: string) => (
    <>
      <label className={error ? 'tix3-row bad' : 'tix3-row'} htmlFor={id}><span>{label}</span>{input}</label>
      {error ? <p className="tix3-err" role="alert" data-testid={`${id}-err`}>{error}</p> : null}
    </>
  );
  return (
    <EditorShell title={isNew ? 'New ticket' : 'Edit ticket'} sub={p.seriesName} backTo={`${P3_PATHS.event(p.seriesId)}/tickets`} banner={showAdmin ? <AdminBanner name={p.organiserName} /> : undefined}>
      {p.readOnly ? <p className="tix3-hint" data-testid="tix3-readonly">{p.lockText ?? 'This event is over, so its tickets cannot be changed.'}</p> : null}
      {payCard ? (
        <div className="tix3-pay" data-testid="t-pay">
          {askOwner ? (
            <>
              <b className="tix3-pay-title">{PAY_TITLE_ASK_OWNER}</b>
              <span className="tix3-pay-line" data-testid="t-pay-line">{PAY_LINE_ASK_OWNER_LIVE}</span>
              <button type="button" className="tix3-pay-btn" data-testid="t-pay-send" onClick={() => { void sendToOwner(); }}>{PAY_BUTTON_SEND}</button>
              {shareNote ? <p className="tix3-saved-note" role="status" data-testid="t-pay-copied">{shareNote}</p> : null}
            </>
          ) : onboard.switchedOff ? (
            <>
              <b className="tix3-pay-title">{canSetUpPayouts(p.role) ? PAY_TITLE_CONNECT : PAY_TITLE_ASK_OWNER}</b>
              <span className="tix3-pay-line" data-testid="t-pay-line">{PAY_LINE_OFF}</span>
            </>
          ) : stripe.state === 'waiting' ? (
            <>
              <b className="tix3-pay-title">{PAY_TITLE_WAITING}</b>
              <span className="tix3-pay-line" data-testid="t-pay-line">{STRIPE_WAITING_REASON}</span>
            </>
          ) : canSetUpPayouts(p.role) ? (
            <>
              <b className="tix3-pay-title">{stripe.state === 'started' ? PAY_TITLE_FINISH : PAY_TITLE_CONNECT}</b>
              <span className="tix3-pay-line" data-testid="t-pay-line">{PAY_LINE_CONNECT}</span>
              <button type="button" className="tix3-pay-btn" data-testid="t-pay-connect" disabled={onboard.busy} aria-busy={onboard.busy} onClick={() => { void onboard.go(); }}>{PAY_BUTTON}</button>
              {onboard.note ? <p className="tix3-pay-err" role="alert" data-testid="t-pay-err">{onboard.note}</p> : null}
            </>
          ) : (
            <>
              <b className="tix3-pay-title">{PAY_TITLE_ASK_OWNER}</b>
              <span className="tix3-pay-line" data-testid="t-pay-line">{PAYOUTS_ASK_OWNER}</span>
            </>
          )}
        </div>
      ) : null}
      {restoredBanner ? <p className="tix3-banner warn" role="status" data-testid="t-restored">{RESTORED_WARN}</p> : null}
      {row('Name', 't-name', <input id="t-name" data-testid="t-name" className="tix3-in" type="text" disabled={off} placeholder={T.namePlaceholder} value={name} aria-invalid={fieldErr.name ? true : undefined} onChange={(e) => { setName(e.target.value); setFieldErr((x) => ({ ...x, name: undefined })); }} />, fieldErr.name)}
      <button type="button" className="tix3-row" data-testid="t-free" role="switch" aria-checked={free} disabled={off} onClick={() => typed(() => { setFree(!free); setFieldErr((x) => ({ ...x, price: undefined })); })}>
        <span>Free</span><span>{free ? 'On' : 'Off'}</span>
      </button>
      {free ? <p className="tix3-hint" data-testid="t-free-hint">{T.freeHint}</p> : (
        <>
          {row(birds.length ? T.priceAfterBird : T.priceLabel, 't-price', <input id="t-price" data-testid="t-price" className="tix3-in" type="number" min="0" step="0.5" inputMode="decimal" disabled={off} placeholder="e.g. 8.50" value={price} aria-invalid={fieldErr.price ? true : undefined} onChange={(e) => typed(() => { setPrice(e.target.value); setFieldErr((x) => ({ ...x, price: undefined })); })} />, fieldErr.price)}
          {p.sold > 0 ? <p className="tix3-hint" data-testid="t-price-from-now">{T.priceFromNow}</p> : null}
          {earlyShown ? (
            <div className="tix3-opt" data-testid="t-early-card">
              <button type="button" className="tix3-optbtn" data-testid="t-early" role="switch" aria-checked={early.on} disabled={off} onClick={() => setEarly({ on: !early.on })}>
                <b>Cheaper early tickets</b>
                <span className="tix3-detail">{early.on ? earlyNote(early.count, penceOf(price)) : 'Off \u00b7 tap to add'}</span>
              </button>
              {early.on ? (
                <>
                  {row(EARLY_PRICE_LABEL, 't-early-price', <input id="t-early-price" data-testid="t-early-price" className="tix3-in" type="text" inputMode="decimal" disabled={off} placeholder="0.00" value={early.price} onChange={(e) => setEarly({ price: e.target.value })} />)}
                  {row(EARLY_COUNT_LABEL, 't-early-count', <input id="t-early-count" data-testid="t-early-count" className="tix3-in" type="text" inputMode="numeric" disabled={off} value={early.count} onChange={(e) => setEarly({ count: e.target.value })} />)}
                </>
              ) : null}
            </div>
          ) : null}
        </>
      )}
      {free || earlyOn ? null : <EarlyBirds price={price} birds={birds} oneOff={p.oneOff} disabled={off} onChange={(b) => typed(() => setBirds(b))} />}
      {row('How many', 't-qty', <input id="t-qty" data-testid="t-qty" className="tix3-in" type="number" min="0" step="1" inputMode="numeric" disabled={off} value={qty} onChange={(e) => typed(() => setQty(e.target.value))} />)}
      {!p.oneOff && !p.type?.occurrenceId ? <p className="tix3-hint" data-testid="t-per-date">per date</p> : null}
      {p.soldMax ? <p className="tix3-hint" data-testid="t-busiest">{T.soldBusiest(p.soldMax)}</p> : null}
      <div className="tix3-sd" data-testid="t-sd">
        <button type="button" className="tix3-sdbtn" data-testid="t-sd-toggle" aria-expanded={sdOpen} disabled={!owner || sdOpen} onClick={() => setSdOpen(true)}>
          <b>{SD_TITLE}</b>
          <span className="tix3-sdline" data-testid="t-sd-line">{saleDatesLine(londonInputToIso(opensAt), londonInputToIso(closesAt))}</span>
        </button>
        {!owner ? <span className="tix3-sdline" data-testid="t-sd-owner">{SD_OWNER_ONLY}</span> : null}
        {owner && sdOpen ? (
          <>
            {([['open', 'Sales open', opensAt, setOpensAt], ['close', 'Sales close', closesAt, setClosesAt]] as const).map(([k, label, val, set]) => (
              <div className="tix3-sdfield" key={k}>
                <label className="tix3-sdlab" htmlFor={`t-sd-${k}`}>{label}</label>
                <input id={`t-sd-${k}`} data-testid={`t-sd-${k}`} className="tix3-sdin" type="datetime-local" disabled={off} value={val} aria-invalid={dateErr[k] ? true : undefined} onChange={(e) => { set(e.target.value); setDateErr({}); setErr(''); }} />
                <button type="button" className="tix3-sdclear" data-testid={`t-sd-${k}-clear`} disabled={off || !val} onClick={() => { set(''); setDateErr({}); setErr(''); }}>Clear</button>
                {dateErr[k] ? <p className="tix3-sderr" role="alert" data-testid={`t-sd-${k}-err`}>{dateErr[k]}</p> : null}
              </div>
            ))}
          </>
        ) : null}
      </div>
      {err ? <p className="tix3-err" role="alert" data-testid="t-err">{err}</p> : null}
      {isNew ? null : <p className="tix3-hint" data-testid="t-sold">{p.soldKnown ? `${p.sold} sold across all dates` : 'Sales count not available right now.'}</p>}
      {!isNew && !p.oneOff && p.type && !p.type.occurrenceId ? <PerDate type={p.type} dates={p.dates ?? []} nights={p.nights} loading={!!p.nightsLoading} /> : null}
      {!isNew && p.type && (p.type.pricePence > 0 || p.basePence > 0) && !p.readOnly ? (
        <section className="tix3-promo" data-testid="t-promo">
          <h2 className="tix3-promo-h">Promo codes</h2>
          <p className="tix3-hint">Codes work on every paid ticket of this event.</p>
          <PromoBoundary render={(C) => (
            <Suspense fallback={<div className="tix3-card tix3-skel" aria-busy="true" data-testid="t-promo-loading" />}>
              <C organiserId={p.organiserId} seriesId={p.seriesId} onSay={(t) => { setPromoAlert(null); setPromoNote(t); }} onAlert={(t) => { setPromoNote(null); setPromoAlert(t); }} />
            </Suspense>
          )} />
          {promoNote ? <p className="tix3-saved-note" role="status" data-testid="t-promo-note">{promoNote}</p> : null}
          {promoAlert ? <p className="tix3-err" role="alert" data-testid="t-promo-alert">{promoAlert}</p> : null}
        </section>
      ) : null}
      {p.readOnly ? null : (
        <>
          {hideSave ? null : <button type="button" className="tix3-btn" data-testid="t-save" disabled={busy} aria-busy={busy} onClick={() => { void save(); }}>Save ticket</button>}
          {holdNew ? <p className="tix3-saved-note" data-testid="t-hold-note">{PAY_SAVED_HOLD}</p> : null}
          {isNew ? null : (
            <>
              <button type="button" className="tix3-remove" data-testid="t-remove" disabled={removeOff} onClick={() => { void remove(); }}>Remove ticket</button>
              {p.sold > 0 ? <p className="tix3-hint" data-testid="t-remove-hint">{T.removeSold}</p> : !p.soldKnown ? <p className="tix3-hint" data-testid="t-remove-hint">We can&rsquo;t check sales right now, so this ticket cannot be removed yet.</p> : null}
            </>
          )}
        </>
      )}
    </EditorShell>
  );
}

/** Route element for events/:seriesId/tickets/new and /:ticketId while switch ticketEditorV3 is on. */
export function TicketEditor() {
  // P394/P398: the new ticket's save refs are held here, ABOVE the event and ticket error shells that unmount the form;
  // P401: they come from the module store, so they also outlive leaving the page (one lookup per visit and key)
  const qc = useQueryClient();
  const { seriesId, ticketId } = useParams();
  const carryKey = `${seriesId ?? ''}|${ticketId ?? 'new'}`;
  const carried = useRef<{ key: string; carry: Carry } | null>(null);
  if (carried.current?.key !== carryKey) carried.current = { key: carryKey, carry: carryOf(qc, carryKey) };
  const carry = carried.current.carry;
  return <WorkspaceGate>{(ws) => <Loaded ws={ws} carry={carry} />}</WorkspaceGate>;
}

function Loaded({ ws, carry }: { carry: Carry; ws: { series: { id: string; name?: string | null; lifecycle_status?: string | null; format?: string | null }; organiserIds?: string[]; dates?: readonly ListDate[] } }) {
  const nav = useNavigate();
  const { ticketId } = useParams();
  const s = ws.series;
  const orgId = ws.organiserIds?.[0];
  const back = `${P3_PATHS.event(s.id)}/tickets`;
  const types = useSeriesTypes(orgId, s.id, false);
  const summary = useSummary(orgId, false);
  const home = useP3Home();
  const role = home.data?.organisers.find((o) => o.id === orgId)?.role ?? null;
  const managed = useManagedTypes(s.id, true);
  const title = ticketId && ticketId !== 'new' ? 'Edit ticket' : 'New ticket';
  const sub = s.name ?? '';
  if (types.isError || managed.isError) {
    return (
      <EditorShell title={title} sub={sub} backTo={back}>
        <div className="tix3-card" role="alert" data-testid="tix3-error">
          <b className="tix3-name">We couldn&rsquo;t load your tickets</b>
          <span className="tix3-detail">Check your connection, then try again.</span>
          <button type="button" className="tix3-btn" data-testid="tix3-retry" onClick={() => { void types.refetch(); void managed.refetch(); }}>Retry</button>
        </div>
      </EditorShell>
    );
  }
  if (!orgId) {
    return (
      <EditorShell title={title} sub={sub} backTo={back}>
        <div className="tix3-card" role="alert" data-testid="tix3-error">
          <b className="tix3-name">We couldn&rsquo;t load your tickets</b>
          <span className="tix3-detail">We can&rsquo;t tell which organiser this event belongs to. Go back and open it again.</span>
        </div>
      </EditorShell>
    );
  }
  if (!types.isSuccess || !types.data || !managed.isSuccess) {
    return <EditorShell title={title} sub={sub} backTo={back}><div className="tix3-card tix3-skel" data-testid="tix3-loading" aria-busy="true" /></EditorShell>;
  }
  const isNew = !ticketId || ticketId === 'new';
  const type = isNew ? null : types.data.find((t) => t.id === ticketId && t.status !== 'closed') ?? null;
  const row = type ? managed.data?.types.find((m) => m.id === type.id) : undefined;
  if (!isNew && (!type || !row)) {
    return (
      <EditorShell title="Edit ticket" sub={sub} backTo={back}>
        <p className="tix3-empty" data-testid="tix3-missing">This ticket no longer exists.</p>
        <Link to={back} className="tix3-btn" data-testid="tix3-missing-back">Back to tickets</Link>
      </EditorShell>
    );
  }
  const lock = eventLock(s.lifecycle_status ?? '');
  const sales = summary.data?.ok ? summary.data.types.find((t) => t.id === type?.id) : undefined;
  const sold = sales?.ticketsSold ?? 0;
  return (
    <TicketEditorForm key={ticketId ?? 'new'} organiserId={orgId} role={role} organiserName={home.data?.organisers.find((o) => o.id === orgId)?.name ?? null} seriesId={s.id} seriesName={sub} seriesLive={s.lifecycle_status === 'live'} oneOff={s.format === 'one_off'}
      type={type} basePence={row?.basePricePence ?? 0} steps={row?.steps ?? []} managed={row} sold={sold} soldMax={type && !type.occurrenceId ? Math.min(sold, type.capacity) : sold}
      soldKnown={!!summary.data?.ok} dates={ws.dates ?? []} nights={sales?.nights} nightsLoading={summary.isPending} readOnly={lock !== null} lockText={lock ?? undefined}
      carry={isNew ? carry : undefined}
      onBack={(notice) => nav(back, { replace: true, state: notice ? { tix3Notice: notice } : undefined })} />
  );
}
