import { useEffect, useRef, useState } from 'react';
import { fetchManagedTypes, removePriceStep, setEarlyBird, setPriceStep, setTicketStatus, upsertTicketType, type WriteResult } from '../../tickets/ticketsApi';
import { formatPence, penceOf, reasonMessage, type TicketType } from '../../tickets/ticketModel';
import {
  EARLY_COUNT_LABEL, EARLY_PRICE_LABEL, earlyCommand, earlyFormOf, earlyInvalid, earlyNote, earlyReasonMessage, stepReasonMessage,
  type EarlyForm, type ManagedType, type PriceStep,
} from '../../tickets/priceSteps';
import { flags } from '@/lib/featureFlags';
import { fetchEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { V2 } from './copy';
import { V2Sheet } from './V2Sheet';
import { useTicketDraft } from './useTicketDraft';
import { useGatedCopy } from '../onboarding/gate';
import { EarlyBirds, birdProblem, formOfStored, instantToBird, wantedOf, type Bird } from './EarlyBirds';

const T = V2.ticketSheet;

/** The sheet's React key: the ticket it shows. Never a loading state: a read finishing must not remount the sheet and wipe what is typed. */
export const ticketSheetKey = (ticketOpen: string): string => ticketOpen;

export interface TicketForm { name: string; free: boolean; price: string; qty: number; birds: Bird[] }

export type Out = { ok: true; id: string | null; changed: boolean; draft?: true } | { ok: false; error: string; wrote?: boolean; createdId?: string; reason?: string | null };
type Existing = Pick<TicketType, 'id' | 'name' | 'capacity' | 'occurrenceId' | 'salesOpenAt' | 'salesCloseAt' | 'pricePence'>;

/** A step starting this soon counts as the current price (a sold price change goes in 60 s ahead). */
export const SOLD_STEP_WINDOW_MS = 120_000;
export const sameInstantOrNull = (a: string | null, b: string | null): boolean => a === b || (!!a && !!b && new Date(a).getTime() === new Date(b).getTime());
const sameAt = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime();
/** A step that has started, or starts within SOLD_STEP_WINDOW_MS: it is the price that counts now (one rule for the list, the form and the save). */
const isCurrentStep = (s: Pick<PriceStep, 'effectiveFrom' | 'isLive'>, now = Date.now()): boolean =>
  s.isLive || Date.parse(s.effectiveFrom) <= now + SOLD_STEP_WINDOW_MS;
/** The price that counts now: the base, or the latest current step (started, or about to start: isCurrentStep). */
export const priceNow = (base: number, steps: readonly Pick<PriceStep, 'effectiveFrom' | 'pricePence' | 'isLive'>[], now = Date.now()): number => {
  let at = -Infinity;
  let price = base;
  for (const s of steps) {
    const t = new Date(s.effectiveFrom).getTime();
    if (isCurrentStep(s, now) && t >= at) { at = t; price = s.pricePence; }
  }
  return price;
};
/** The price that counted before a sold price change still about to start: base or the latest started step. */
const priceStarted = (base: number, steps: readonly Pick<PriceStep, 'effectiveFrom' | 'pricePence' | 'isLive'>[]): number => {
  let at = -Infinity;
  let price = base;
  for (const s of steps) {
    const t = new Date(s.effectiveFrom).getTime();
    if (s.isLive && t >= at) { at = t; price = s.pricePence; }
  }
  return price;
};
const refusal = (r: WriteResult, steps = false) => (steps ? stepReasonMessage(r.reason) : reasonMessage(r.reason));

/**
 * The series' lifecycle as the server holds it now (a fresh read, not the cached workspace). The snapshot said draft,
 * but the event may have gone live in another tab: the go-live trigger only flips draft tickets AT go-live, so a row
 * made after it would stay a draft for ever. A failed read keeps today's draft path (the trigger covers a later go-live).
 */
const liveNow = async (seriesId: string): Promise<boolean> => {
  try { return (await fetchEventWorkspace(seriesId)).series.lifecycle_status === 'live'; } catch { return false; }
};

/** A step after a NEW ticket row was made threw: the row exists (a draft) and its id must reach the caller so it can close it. */
export class HalfMadeTicketError extends Error {
  readonly createdId: string;
  constructor(createdId: string, cause: unknown) {
    super(cause instanceof Error ? cause.message : 'ticket half made', { cause });
    this.name = 'HalfMadeTicketError';
    this.createdId = createdId;
  }
}
/** The id of the half-made row a thrown save left behind, if any. */
export const halfMadeIdOf = (e: unknown): string | undefined => (e instanceof HalfMadeTicketError ? e.createdId : undefined);
/** The server's own error behind a thrown save (what the onboarding gate reads). */
export const causeOf = (e: unknown): unknown => (e instanceof HalfMadeTicketError ? e.cause : e);
/**
 * Close the half-made row held in ref. true = nothing left open (no id, closed, or refused for good: a refusal is
 * permanent, so the ref is cleared). false = the close threw: the id stays so the next Save tries again first.
 */
export const closeHalfMade = async (ref: { current: string | null }): Promise<boolean> => {
  const id = ref.current;
  if (!id) return true;
  try { await setTicketStatus(id, 'closed'); } catch { return false; }
  ref.current = null;
  return true;
};

/**
 * Save one ticket the way the old editor does: ticket_type_upsert_v1 for name / base price / places, then the
 * price steps (ticket_price_step_set_v1 / _remove_v1) so the sheet's early birds become base + steps.
 * Steps that went away are removed first; a step already live is never moved or removed (refused before any write).
 * An untouched ticket sends nothing. On a draft series (seriesLive false) a NEW ticket is not put on sale: it stays a
 * draft row and goes on sale when the event goes live (ticket_type_set_status_v1 refuses series_not_live),
 * unless a fresh read finds the series already live (liveNow): then it goes on sale like on a live series.
 */
export async function writeTicket(a: { organiserId: string; seriesId: string; seriesLive: boolean; type: Existing | null; basePence: number; steps: readonly PriceStep[]; form: TicketForm; sold?: number; force?: boolean; /** undefined = keep stored, null = clear */ salesOpenAt?: string | null; salesCloseAt?: string | null }): Promise<Out> {
  const w = wantedOf(a.form.free, a.form.price, a.form.birds);
  if ('error' in w) return { ok: false, error: w.error };
  const name = a.form.name.trim() || 'Ticket';
  let wrote = false;
  // a sold type keeps its started steps as history: the form shows the price counting now plus the coming steps only (formOfType)
  const soldType = !!a.type && (a.sold ?? 0) > 0;
  const now = Date.now();
  const nowPence = soldType ? priceNow(a.basePence, a.steps, now) : a.basePence;
  const cur = soldType ? a.steps.filter((s) => !isCurrentStep(s, now)) : [...a.steps];
  // a sold price change still about to start (not live yet): saving again replaces or removes it, never piles on
  const pending = soldType ? [...a.steps].reverse().find((s) => !s.isLive && isCurrentStep(s, now)) : undefined;
  const keep = Math.min(cur.length, w.steps.length);
  // a stored step keeps its exact instant while the sheet still shows the same date and time for it (a stored 00:00
  // shows as 23:59 the day before and comes back as the same instant); a time-only edit is a real move
  const sameShown = (a: string, b: string) => JSON.stringify(instantToBird(a)) === JSON.stringify(instantToBird(b));
  const moves = w.steps
    .map((s, i) => {
      const was = cur[i] as PriceStep | undefined;
      return { s: was && sameShown(was.effectiveFrom, s.at) ? { ...s, at: was.effectiveFrom } : s, was };
    })
    .filter((m) => !m.was || !sameAt(m.was.effectiveFrom, m.s.at) || m.was.pricePence !== m.s.pence);
  const gone = cur.slice(keep);
  if (moves.some((m) => m.was?.isLive) || gone.some((g) => g.isLive)) return { ok: false, error: T.birdLive };
  // a new or moved step must start in the future (the server refuses step_in_past)
  if (moves.some((m) => (!m.was || !sameAt(m.was.effectiveFrom, m.s.at)) && Date.parse(m.s.at) <= now)) return { ok: false, error: T.birdPast };
  // a sold type refuses a base price change in the upsert: its new price goes in as a step that counts from now on
  // compare with the price that counts NOW (base, or the latest step already started), not the stored base
  const soldPrice = soldType && w.basePence !== nowPence;
  // sale dates: undefined = keep the stored value, null = clear it; only a different instant counts as a change
  const datesSame = (a.salesOpenAt === undefined || sameInstantOrNull(a.salesOpenAt, a.type?.salesOpenAt ?? null)) && (a.salesCloseAt === undefined || sameInstantOrNull(a.salesCloseAt, a.type?.salesCloseAt ?? null));
  const baseSame = !a.force && !!a.type && (soldPrice || nowPence === w.basePence) && a.type.name === name && a.type.capacity === a.form.qty && datesSame;
  if (!a.force && a.type && baseSame && !soldPrice && !moves.length && !gone.length) return { ok: true, id: a.type.id, changed: false };
  for (const g of [...gone].reverse()) {
    const r = await removePriceStep(g.id);
    if (!r.ok) return { ok: false, error: refusal(r, true), wrote };
    wrote = true;
  }
  let id = a.type?.id ?? null;
  if (!a.type || !baseSame) {
    const r = await upsertTicketType({
      id, organiserId: a.organiserId, seriesId: a.seriesId, occurrenceId: a.type?.occurrenceId ?? null, name, pricePence: soldType && a.type ? a.type.pricePence : w.basePence, capacity: a.form.qty,
      salesOpenAt: a.salesOpenAt !== undefined ? a.salesOpenAt : a.type?.salesOpenAt ?? null, salesCloseAt: a.salesCloseAt !== undefined ? a.salesCloseAt : a.type?.salesCloseAt ?? null,
    });
    if (!r.ok) return { ok: false, error: refusal(r), wrote, reason: r.reason };
    wrote = true;
    id = id ?? r.id ?? null;
  }
  if (!id) return { ok: false, error: T.notSaved, wrote };
  const createdId = a.type ? undefined : id;
  // a throw from here on must not lose the new row's id: the caller closes the half-made row (HalfMadeTicketError)
  try {
    if (soldPrice) {
      // back to the price before the pending change: remove it; else replace it (or add one when none is pending)
      const r = pending && w.basePence === priceStarted(a.basePence, a.steps)
        ? await removePriceStep(pending.id)
        : await setPriceStep({ p_ticket_type_id: id, p_step_id: pending?.id ?? null, p_effective_from: new Date(Date.now() + 60_000).toISOString(), p_price_pence: w.basePence });
      if (!r.ok) return { ok: false, error: refusal(r, true), wrote, createdId };
      wrote = true;
    }
    for (const m of moves) {
      const r = await setPriceStep({ p_ticket_type_id: id, p_step_id: m.was?.id ?? null, p_effective_from: m.s.at, p_price_pence: m.s.pence });
      if (!r.ok) return { ok: false, error: refusal(r, true), wrote, createdId };
      wrote = true;
    }
    if (!a.type && !a.seriesLive && !(await liveNow(a.seriesId))) return { ok: true, id, changed: true, draft: true };
    if (!a.type) {
      const st = await setTicketStatus(id, 'on_sale');
      if (!st.ok) return { ok: false, error: refusal(st), wrote, createdId };
    }
    return { ok: true, id, changed: true };
  } catch (e) {
    if (createdId) throw new HalfMadeTicketError(createdId, e);
    throw e;
  }
}

/**
 * Which tier cards are history on an UNSOLD ticket (a sold one drops started steps, formOfType): a tier whose own end
 * or whose price (the step before it) has started is locked; it is "running now" when only its price has started.
 */
export const birdLocks = (steps: readonly PriceStep[], sold: boolean, now = Date.now()): { locked: boolean[]; running: boolean[] } => {
  if (sold) return { locked: [], running: [] };
  const on = steps.map((s) => isCurrentStep(s, now));
  return { locked: on.map((x, i) => x || (i > 0 && on[i - 1])), running: on.map((x, i) => !x && i > 0 && on[i - 1]) };
};

/** A sold type shows the price counting now and only the steps still to come (a started step is history, see writeTicket). */
export const formOfType = (t: Pick<TicketType, 'name' | 'pricePence' | 'capacity'>, steps: readonly PriceStep[], base = t.pricePence, sold = false): TicketForm => {
  const s = sold ? steps.filter((x) => !isCurrentStep(x)) : steps;
  const b = sold ? priceNow(base, steps) : base;
  return { name: t.name, free: b === 0 && !s.length, qty: t.capacity, ...formOfStored(b, s) };
};

/**
 * The unsold and sold forms of a ticket have the same price fields (free / price / birds): no step has started, so
 * a typed form is valid in either sales state and nothing needs re-deriving (review 2748w-r3).
 */
export const sameSoldShape = (t: Pick<TicketType, 'name' | 'pricePence' | 'capacity'>, steps: readonly PriceStep[], base = t.pricePence): boolean => {
  const o = formOfType(t, steps, base, false);
  const f = formOfType(t, steps, base, true);
  return o.free === f.free && o.price === f.price && JSON.stringify(o.birds) === JSON.stringify(f.birds);
};

/** The success line: a draft ticket says when it goes on sale (behind flag waysInRebuild). */
export const savedLine = (out: { draft?: true }): string => (out.draft && flags.waysInRebuild ? T.savedDraft : T.saved);

export const EARLY_OFF_FIRST = 'A free ticket cannot have an early bird price. Turn Free off, turn Cheaper first tickets off, then save.';
/** Done found the price fields built for the other sales state (sales came in, or went back to 0, while typing): nothing written. */
const SHAPE_CHANGED = 'The sales count changed while you were editing. Check the price, then press Done again.';

export interface TicketSheetProps {
  organiserId: string;
  seriesId: string;
  /** the series is live: false = a draft, whose new ticket stays a draft until the event goes live */
  seriesLive: boolean;
  /** null = a new ticket */
  type: (Existing & Pick<TicketType, 'pricePence' | 'status'>) | null;
  basePence: number;
  steps: readonly PriceStep[];
  /** the managed row (early tier fields); read only behind flag ticketEarlyBird */
  managed?: ManagedType;
  oneOff: boolean;
  /** tickets sold (busiest-night count) and across all dates, with the pence taken */
  soldMax: number;
  soldAll: number;
  /** false while the sales summary is loading or failed: sold-count guards then refuse (never read as 0) */
  soldKnown?: boolean;
  pence: number;
  onClose: () => void;
  /** a write landed (or the ticket was removed): the screen refreshes and shows the toast */
  onDone: (text: string, undo?: () => Promise<void>) => void;
  onFail: (text: string) => void;
}

/** SH-TICKET: add or change one ticket. Done saves, Remove closes the ticket; both toast with Undo. */
export function TicketSheetV2(p: TicketSheetProps) {
  const isNew = !p.type;
  const first = p.type ? formOfType(p.type, p.steps, p.basePence, p.soldAll > 0) : { name: '', free: false, price: '', qty: 50, birds: [] as Bird[] };
  // the draft copy on the phone: restored once on open when it was made against this same server row
  const startJson = JSON.stringify({ name: first.name, free: first.free, price: first.price, qty: String(first.qty), birds: first.birds });
  // the sold flag is part of the row: a draft made in the other shape (unsold vs sold) is dropped
  const baseKey = JSON.stringify([p.type?.name ?? null, p.type?.capacity ?? null, p.type?.pricePence ?? null, p.basePence, p.steps.length, p.soldAll > 0]);
  const draft = useTicketDraft(p.seriesId, p.type?.id ?? null, baseKey, startJson);
  const d0 = draft.restored;
  const [name, setName] = useState(d0 ? d0.name : first.name);
  const [free, setFree] = useState(d0 ? d0.free : first.free);
  const [price, setPrice] = useState(d0 ? d0.price : first.price);
  const [qty, setQty] = useState(d0 ? d0.qty : String(first.qty));
  const [birds, setBirds] = useState<Bird[]>(d0 ? (d0.birds as Bird[]) : first.birds);
  const [err, setErr] = useState('');
  const gated = useGatedCopy();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  // Early bird count tier (flag ticketEarlyBird): not with date early birds, not on a free ticket.
  const [early, setEarlyForm] = useState<EarlyForm>(() => (d0?.early ? (d0.early as EarlyForm) : earlyFormOf(p.managed)));
  const earlyShown = flags.ticketEarlyBird && !free && birds.length === 0;
  const earlyOn = earlyShown && early.on;
  const setEarly = (x: Partial<EarlyForm>) => { setErr(''); setEarlyForm({ ...early, ...x }); };
  /** a new ticket whose early write was refused: the ticket exists, a retry must not make a second one */
  const savedId = useRef<string | null>(null);
  // whether that first write left the row a draft (the server may have said live although the snapshot said draft)
  const savedDraft = useRef(false);
  // a new ticket row that could not be closed after a failed save; the next Save closes it first
  const halfMade = useRef<string | null>(null);
  const sold = p.soldAll;
  // keep the draft while typing (an untouched form stores nothing)
  // draft.save changes with the row fingerprint (sales arriving): re-save so a typed draft follows the new base
  // the sales state (sold or unsold) the price fields were built in: a sold save takes the price counting now plus the
  // coming steps, an unsold one the base plus every step. A restored draft says which; an older draft is this open's shape.
  const formSoldShape = useRef(typeof d0?.sold === 'boolean' ? d0.sold : p.soldAll > 0);
  useEffect(() => { draft.save({ name, free, price, qty, birds, early: early.on ? early : undefined, sold: formSoldShape.current }); }, [name, free, price, qty, birds, early, draft.save]); // eslint-disable-line react-hooks/exhaustive-deps
  // the sold count can arrive after the sheet opened: re-derive an UNTOUCHED form from it, never a typed one
  // compare against the form as it was derived BEFORE this change (the previous sold flag), not startJson (already the new shape)
  const soldWas = useRef(p.soldAll > 0);
  useEffect(() => {
    const now = p.soldAll > 0;
    const was = soldWas.current;
    if (now === was) return;
    soldWas.current = now;
    if (!p.type) return;
    // no started step: both shapes have the same price fields, so a typed form already fits the new state
    if (sameSoldShape(p.type, p.steps, p.basePence)) { formSoldShape.current = now; return; }
    const o = formOfType(p.type, p.steps, p.basePence, was);
    if (JSON.stringify({ name, free, price, qty, birds }) !== JSON.stringify({ name: o.name, free: o.free, price: o.price, qty: String(o.qty), birds: o.birds })) return;
    const f = formOfType(p.type, p.steps, p.basePence, now);
    formSoldShape.current = now;
    setName(f.name); setFree(f.free); setPrice(f.price); setQty(String(f.qty)); setBirds(f.birds);
  }, [p.soldAll]); // eslint-disable-line react-hooks/exhaustive-deps
  const locks = birdLocks(p.steps, formSoldShape.current);
  const birdsBlocked = !free && !earlyOn && birds.some((_, i) => !locks.locked[i] && !!birdProblem(birds, i));
  const current = (): TicketForm => ({ name, free, price, qty: Math.round(Number(qty)), birds });

  const run = async (job: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setErr('');
    try { await job(); } finally { inFlight.current = false; setBusy(false); }
  };

  const restore = async (back: TicketForm, type: Existing) => {
    const fresh = await fetchManagedTypes(p.seriesId);
    const row = fresh.types.find((m) => m.id === type.id);
    const r = await writeTicket({ organiserId: p.organiserId, seriesId: p.seriesId, seriesLive: p.seriesLive, type, basePence: row?.basePricePence ?? 0, steps: row?.steps ?? [], form: back, sold, force: true });
    if ('error' in r) throw new Error(r.error);
  };

  const done = () => run(async () => {
    const f = current();
    if (!isNew && p.soldKnown === false) { setErr(T.notSaved); return; }
    // shapeMismatch: the price fields were built for the other sales state; saving them through this state's path would
    // write a wrong live price (review 2748w-r2). Write nothing, keep what is typed, rebuild only the price fields.
    // shapes that do not really differ (no started step) are no mismatch: the typed price saves as it is (review 2748w-r3)
    const shapeMismatch = !!p.type && formSoldShape.current !== sold > 0 && !sameSoldShape(p.type, p.steps, p.basePence);
    if (p.type && shapeMismatch) {
      const g = formOfType(p.type, p.steps, p.basePence, sold > 0);
      formSoldShape.current = sold > 0;
      setFree(g.free); setPrice(g.price); setBirds(g.birds);
      draft.save({ name, free: g.free, price: g.price, qty, birds: g.birds, early: early.on ? early : undefined, sold: sold > 0 });
      setErr(SHAPE_CHANGED);
      return;
    }
    if (!Number.isFinite(f.qty) || f.qty < 0) { setErr(T.qtyBad); return; }
    if (f.qty < p.soldMax) { setErr(T.qtyLow(p.soldMax)); return; }
    const back = p.type ? formOfType(p.type, p.steps, p.basePence, sold > 0) : null;
    const earlyBad = earlyShown ? earlyInvalid(early) : null;
    if (earlyBad) { setErr(earlyReasonMessage(earlyBad)); return; }
    // A saved early tier cannot ride on a free ticket (the early price would still be charged): refuse before any write.
    if (flags.ticketEarlyBird && f.free && p.managed?.earlyPricePence != null) { setErr(EARLY_OFF_FIRST); return; }
    // a half-made row from an earlier failed save is closed first: nothing new is made while it is still open
    // (only awaited when a row is waiting: an ordinary save must start its write in the same tick)
    if (!savedId.current && halfMade.current && !(await closeHalfMade(halfMade))) { setErr(T.notSaved); p.onFail(T.notSaved); return; }
    const out: Out = savedId.current
      ? { ok: true, id: savedId.current, changed: false, ...(savedDraft.current ? { draft: true as const } : {}) }
      : await writeTicket({ organiserId: p.organiserId, seriesId: p.seriesId, seriesLive: p.seriesLive, type: p.type, basePence: p.basePence, steps: p.steps, form: f, sold })
        .catch((e: unknown): Out => ({ ok: false, error: gated(causeOf(e), () => T.notSaved) ?? '', wrote: true, createdId: halfMadeIdOf(e) }));
    if ('error' in out) {
      // a write may have landed before the failure: put the old ticket back, best effort
      if (p.type && back && out.wrote === true) { try { await restore(back, p.type); } catch { /* the refresh shows the truth */ } }
      // a new ticket whose later step failed: close the half-made row so a retry cannot make a second one
      if (!p.type && out.createdId) { halfMade.current = out.createdId; await closeHalfMade(halfMade); }
      setErr(out.error); p.onFail(out.error);
      return;
    }
    const type = p.type;
    const id = out.id;
    const row = earlyShown && id ? (p.managed && p.managed.id === id ? p.managed : ({ id, earlyPricePence: null, earlyCapacity: null } as unknown as ManagedType)) : undefined;
    const cmd = row ? earlyCommand(early, row) : null;
    if (cmd) {
      let refusal: string | null = null;
      // '' = refused by the onboarding gate: still not saved, its sheet is the answer
      try { const e = await setEarlyBird(cmd); if (!e.ok) refusal = earlyReasonMessage(e.reason); } catch (e) { refusal = gated(e, () => earlyReasonMessage(null)) ?? ''; }
      if (refusal !== null) {
        if (!type) { savedId.current = id; savedDraft.current = out.draft === true; }
        setErr(refusal); p.onFail(refusal);
        return;
      }
    }
    draft.clear();
    if (!out.changed && !cmd) { p.onClose(); return; }
    p.onClose();
    p.onDone(savedLine(out), cmd && type ? undefined : type && back ? () => restore(back, type) : id ? async () => { const r = await setTicketStatus(id, 'closed'); if (!r.ok) throw new Error('undo'); } : undefined);
  });

  const remove = () => run(async () => {
    const t = p.type;
    if (!t || sold > 0 || p.soldKnown === false) return;
    let r: WriteResult;
    try { r = await setTicketStatus(t.id, 'closed'); } catch { r = { ok: false, reason: null }; }
    if (!r.ok) { setErr(reasonMessage(r.reason)); p.onFail(reasonMessage(r.reason)); return; }
    draft.clear();
    p.onClose();
    p.onDone(T.removed, async () => { const u = await setTicketStatus(t.id, t.status); if (!u.ok) throw new Error('undo'); });
  });

  return (
    <V2Sheet open title={isNew ? T.titleNew : T.title} onClose={() => { draft.clear(); p.onClose(); }}>
      <div className="grp" data-testid="ticket-sheet">
        <label className="flab" htmlFor="t-name">{T.nameLabel}</label>
        <input id="t-name" data-testid="t-name" className="fld" type="text" placeholder={T.namePlaceholder} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="swrow" data-testid="t-free" role="switch" aria-checked={free} onClick={() => setFree(!free)}>
          <span>{T.free}</span><span className={`sw${free ? ' on' : ''}`} />
        </button>
        {free ? <p className="hint" data-testid="t-free-hint">{T.freeHint}</p> : (
          <>
            <label className="flab" htmlFor="t-price">{birds.length ? T.priceAfterBird : T.priceLabel}</label>
            <input id="t-price" data-testid="t-price" className="fld" type="number" min="0" step="0.5" inputMode="decimal" placeholder={T.pricePlaceholder} value={price} onChange={(e) => setPrice(e.target.value)} />
            {flags.waysInV2 && sold > 0 ? <p className="hint" data-testid="t-price-from-now">{T.priceFromNow}</p> : null}
            {earlyShown ? (
              <>
                <button type="button" className="swrow" data-testid="t-early" role="switch" aria-checked={early.on} disabled={busy} onClick={() => setEarly({ on: !early.on })}>
                  <span>Cheaper first tickets</span><span className={`sw${early.on ? ' on' : ''}`} />
                </button>
                {early.on ? (
                  <>
                    <label className="flab" htmlFor="t-early-price">{EARLY_PRICE_LABEL}</label>
                    <input id="t-early-price" data-testid="t-early-price" className="fld" type="text" inputMode="decimal" placeholder="0.00" value={early.price} onChange={(e) => setEarly({ price: e.target.value })} />
                    <label className="flab" htmlFor="t-early-count">{EARLY_COUNT_LABEL}</label>
                    <input id="t-early-count" data-testid="t-early-count" className="fld" type="text" inputMode="numeric" value={early.count} onChange={(e) => setEarly({ count: e.target.value })} />
                    <p className="hint" data-testid="t-early-note">{earlyNote(early.count, penceOf(price))}</p>
                  </>
                ) : null}
              </>
            ) : null}
          </>
        )}
        <label className="flab" htmlFor="t-qty">{T.qtyLabel}</label>
        <input id="t-qty" data-testid="t-qty" className="fld" type="number" min="0" step="1" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
        {p.soldMax ? <p className="hint" data-testid="t-busiest">{T.soldBusiest(p.soldMax)}</p> : null}
        {err ? <p className="err" role="alert" data-testid="t-err">{err}</p> : null}
        {free || earlyOn ? null : <EarlyBirds price={price} birds={birds} oneOff={p.oneOff} disabled={busy} locked={locks.locked} running={locks.running} onChange={setBirds} />}
        {isNew ? null : <p className="txt" data-testid="t-sold">{T.soldLine(sold, formatPence(p.pence))}</p>}
        <button type="button" className="btn pri" data-testid="t-done" disabled={busy || birdsBlocked} aria-busy={busy} onClick={() => { void done(); }}>{T.done}</button>
        {isNew ? null : (
          <>
            <button type="button" className="btn dan" data-testid="t-remove" disabled={busy || sold > 0 || p.soldKnown === false} aria-busy={busy} onClick={() => { void remove(); }}>{T.remove}</button>
            {sold > 0 ? <p className="hint" data-testid="t-remove-hint">{T.removeSold}</p> : null}
          </>
        )}
      </div>
    </V2Sheet>
  );
}
