import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { venueOverridePatch } from '@/modules/organiser/dates/venueOverride';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import { useVenueOptions, type VenueOption } from '@/modules/organiser/shared/publicVenues';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { ORGANISER_HOME_KEY, runCommandBatch } from '@/modules/organiser/shared/selfServeApi';
import { commandErrorMessage, isOnboardingRefusal } from '@/modules/organiser/shared/selfServeErrors';
import { envelope, newIdempotencyKey, overrideCommand, type OwnerCommand } from '@/modules/organiser/shared/seriesCommands';
import { useGatedCopy } from '@/modules/organiser/p3/onboarding/gate';
import {
  checkVenuePeople, fetchHiddenFlyer, hiddenFlyerKey, readOwnVenueDates, sendFlyerIsRight,
  type OwnVenueDate, type VenuePeople, type VenueTarget,
} from '@/modules/organiser/p3/data/venueChange';
import type { ScopedDone, ScopedResult } from '@/modules/organiser/p3/screens/ScopeSheet';
import type { ScopedRequest } from '@/modules/organiser/p3/data/scopeAsk';
import { EveryWeekSheet, OldFlyerSheet, VenueConfirmSheet } from '@/modules/organiser/p3/v2/VenueSheets';
import type { PickedCity } from '@/modules/organiser/p3/v2/WhereSheet';
import type { WriteStep } from '@/modules/organiser/p3/v2/editorModel';

/** A venue the finder handed over; a just-added one is not in the cached list, so its name travels too. */
export type PickedVenue = PickedCity & { name?: string };

const VENUE_CHANGE = {
  datesDiffer: 'The dates with their own venue have changed. Nothing was saved. Reload and try again.',
  stillHidden: 'Your flyer is still hidden. Try again.',
} as const;
/** The check is usually quick: "Checking..." shows only when it is not, so nothing flashes when nobody has a place. */
const SHOW_COUNTING_MS = 400;

interface VenueAsk {
  target: VenueTarget; venueId: string | null; fromId: string | null; picked?: PickedVenue;
  /** After "Change the venue for". */
  dateWords: string;
  /** The change is for every date of a repeating event: its dates with their own venue are asked about too. */
  every?: Pick<EventWorkspace, 'dates'>;
  /** The screen has an Undo after the save. */
  undo?: boolean;
}
/** `move`: the dates with their own venue that move too ([] = they keep it). */
/** `kept`: the person answered "Keep {old venue}", as against a failed check. */
export type VenueAnswer = { go: false; error: string | null; kept?: true } | { go: true; move: OwnVenueDate[] };
interface FlyerAsk {
  target: VenueTarget; fromId: string | null;
  /** Open the screen's own flyer picker. */
  onAdd: () => void;
  /** Answered, or nothing to ask. `problem`: the words to show when the answer did not save. */
  onDone?: (problem: string | null) => void;
}

const addressOf = (v: VenueOption | undefined, picked?: PickedVenue): string =>
  [v?.address, v?.postcode].filter(Boolean).join(' ') || v?.city_name || picked?.city_name || 'no address yet';

/**
 * The questions around a venue change, for every screen that writes a venue: `ask` before the save, `offerFlyer`
 * after it. The screen draws `node`. Nothing here saves a venue. A closed or unmounted screen never gets an answer,
 * so nothing is saved.
 */
export function useVenueChange() {
  const venues = useVenueOptions();
  const qc = useQueryClient();
  const [open, setOpen] = useState<{ ask: VenueAsk; state: 'waiting' | 'counting' | 'failed' | VenuePeople } | null>(null);
  const [moveThem, setMoveThem] = useState(false);
  const [flyer, setFlyer] = useState<{ url: string; fromId: string | null; failed: boolean } | null>(null);
  const settle = useRef<((a: VenueAnswer) => void) | null>(null);
  const flyerAsk = useRef<FlyerAsk | null>(null);
  const flyerUrl = useRef<string | null>(null);
  /** Goes up when a check is started, answered or dropped: an older reply is not for this question. */
  const turn = useRef(0);
  const reading = useRef(false);
  useEffect(() => () => { turn.current += 1; settle.current = null; flyerAsk.current = null; }, []);

  const answer = (a: VenueAnswer) => {
    const f = settle.current;
    settle.current = null; // a second tap answers nothing
    turn.current += 1;
    setOpen(null);
    f?.(a);
  };
  const count = async (q: VenueAsk) => {
    turn.current += 1;
    const mine = turn.current;
    setOpen({ ask: q, state: 'waiting' });
    const slow = window.setTimeout(() => { if (mine === turn.current) setOpen({ ask: q, state: 'counting' }); }, SHOW_COUNTING_MS);
    let state: 'failed' | VenuePeople;
    try { state = await checkVenuePeople(q.target, q.venueId); } catch { state = 'failed'; }
    window.clearTimeout(slow);
    if (mine !== turn.current) return;
    if (state !== 'failed' && state.holders + state.guestList === 0 && !(q.every && state.ownVenueDates > 0)) answer({ go: true, move: [] });
    else setOpen({ ask: q, state });
  };
  const ask = (q: VenueAsk): Promise<VenueAnswer> => {
    if (settle.current) return Promise.resolve({ go: false, error: null });
    return new Promise((resolve) => { settle.current = resolve; setMoveThem(false); void count(q); });
  };
  const keep = () => answer({ go: false, error: null, kept: true });
  const change = async (q: VenueAsk, own: number) => {
    if (!q.every || !moveThem) { answer({ go: true, move: [] }); return; }
    if (reading.current) return;
    reading.current = true;
    const mine = turn.current;
    try {
      const move = await readOwnVenueDates(q.every, own, q.venueId);
      if (mine === turn.current) answer({ go: true, move });
    } catch (e) {
      if (mine === turn.current) answer({ go: false, error: e instanceof Error && e.message === 'own_venue_dates_differ' ? VENUE_CHANGE.datesDiffer : commandErrorMessage(e) });
    } finally { reading.current = false; }
  };

  const offerFlyer = async (q: FlyerAsk) => {
    flyerAsk.current = q;
    let url: string | null = null;
    try { url = await fetchHiddenFlyer(q.target); } catch { /* not known: nothing is asked; the card on the date asks again */ }
    if (flyerAsk.current !== q) return;
    if (url) { flyerUrl.current = url; setFlyer({ url, fromId: q.fromId, failed: false }); } else { flyerAsk.current = null; q.onDone?.(null); }
  };
  /** The picker it opened could not save the new flyer: the sheet comes back and says so. The venue change stays. */
  const flyerFailed = () => { if (flyerAsk.current && flyerUrl.current) setFlyer({ url: flyerUrl.current, fromId: flyerAsk.current.fromId, failed: true }); };
  /** From the card on the date: straight to the picker, and back to the sheet when that fails. */
  const replaceFlyer = (q: FlyerAsk, url: string) => { flyerAsk.current = q; flyerUrl.current = url; q.onAdd(); };
  const flyerDone = (problem: string | null) => { const q = flyerAsk.current; flyerAsk.current = null; setFlyer(null); q?.onDone?.(problem); };
  const righting = useRef(false);
  /** Tells the server the flyer is right; returns the words to show when that did not save. */
  const flyerIsRight = async (target: VenueTarget): Promise<string | null> => {
    if (righting.current) return null;
    righting.current = true;
    try {
      await sendFlyerIsRight(target);
      invalidatePublicEventCaches(qc);
      return null;
    } catch { return VENUE_CHANGE.stillHidden; } finally {
      righting.current = false;
      void qc.invalidateQueries({ queryKey: ['organiser-hidden-flyer'] });
    }
  };

  // The finder under these sheets keeps Tab and Escape for itself, so they are taken first, on the window.
  const shown = (!!open && open.state !== 'waiting') || !!flyer;
  const esc = useRef<() => void>(() => undefined);
  useEffect(() => { esc.current = open ? keep : () => flyerDone(null); });
  const face = open ? String(typeof open.state === 'string' ? open.state : 'known') : flyer ? 'flyer' : '';
  useEffect(() => {
    if (!shown) return undefined;
    const buttons = () => Array.from(document.querySelectorAll<HTMLElement>('.nfs button:not([disabled]), .nfs input'));
    const before = document.activeElement as HTMLElement | null;
    buttons()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Tab') return;
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') { esc.current(); return; }
      const all = buttons();
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  }, [shown, face]);

  const nameOf = (id: string | null) => venues.data?.find((v) => v.id === id)?.name;
  let node: ReactNode = null;
  if (open && open.state !== 'waiting') {
    const { ask: q, state } = open;
    const row = venues.data?.find((v) => v.id === q.venueId);
    const to = row?.name ?? q.picked?.name ?? 'the new venue';
    const toAddress = addressOf(row, q.picked);
    const known = typeof state === 'object' ? state : null;
    node = q.every && known && known.ownVenueDates > 0 ? (
      <EveryWeekSheet to={to} toAddress={toAddress} ownVenueDates={known.ownVenueDates} moveThem={moveThem} holders={known.holders} holdersAll={known.holdersAll}
        onToggle={() => setMoveThem((v) => !v)} onChange={() => void change(q, known.ownVenueDates)} onKeep={keep} />
    ) : (
      <VenueConfirmSheet dateWords={q.dateWords} from={nameOf(q.fromId) ?? 'the venue you have'} to={to} toAddress={toAddress} undo={q.undo}
        count={known ? { kind: 'known', holders: known.holders, guestList: known.guestList } : { kind: state === 'failed' ? 'failed' : 'counting' }}
        onChange={() => answer({ go: true, move: [] })} onKeep={keep} onRetry={() => void count(q)} />
    );
  } else if (flyer) {
    node = (
      <OldFlyerSheet flyerUrl={flyer.url} from={nameOf(flyer.fromId) ?? 'the old venue'} uploadFailed={flyer.failed}
        onAdd={() => { setFlyer(null); flyerAsk.current?.onAdd(); }}
        onRight={() => { const q = flyerAsk.current; if (q && !righting.current) void flyerIsRight(q.target).then(flyerDone); }}
        onKeep={() => flyerDone(null)} />
    );
  }
  return { ask, offerFlyer, replaceFlyer, flyerFailed, flyerIsRight, node };
}
export type VenueChange = ReturnType<typeof useVenueChange>;

/** The hidden flyer of one date for its card. `version`: anything that changes when the date or event is saved. No answer yet = null, so no card. */
export function useHiddenFlyer(target: VenueTarget, version: string, on: boolean): string | null {
  const q = useQuery({ queryKey: [...hiddenFlyerKey(target), version], queryFn: () => fetchHiddenFlyer(target), enabled: on, staleTime: 0, retry: 1 });
  return q.data ?? null;
}

/** The steps that take the own venue off these dates, and what Undo puts back. They go in ONE all-or-nothing call with the event's step. */
export async function ownVenueSteps(dates: readonly OwnVenueDate[], part: string, venues: VenueOption[] | undefined): Promise<{ steps: WriteStep[]; before: Record<string, unknown>[] }> {
  const was = new Map<string | null, { venue_id: string | null; city_id: string | null }>();
  for (const d of dates) if (!was.has(d.venueId)) was.set(d.venueId, await venueOverridePatch(d.venueId, venues));
  return {
    steps: dates.map((d) => ({ part, target: 'occurrence' as const, id: d.id, version: d.version, command: overrideCommand({ venue_id: null, city_id: null }), order: 1 as const, together: true as const })),
    before: dates.map((d) => ({ ...was.get(d.venueId)! })),
  };
}

/**
 * The same questions for the two one-form screens (Edit night, Details), whose venue is saved with the other fields:
 * by the plain save, or through "Which dates?". `every`: the event has more than one date.
 */
export function useFormVenue({ ws, venueId, changed, coverChanged, picked, plan, version, every, onKeep }: {
  ws: EventWorkspace; venueId: string | null; changed: boolean; coverChanged: boolean; picked?: PickedVenue; plan: readonly OwnerCommand[]; version: number | null; every: boolean;
  /** "Keep {old venue}": the screen closes what it has open and puts its venue field back. */
  onKeep?: () => void;
}) {
  const venue = useVenueChange();
  const qc = useQueryClient();
  const gated = useGatedCopy();
  const seriesId = ws.series.id;
  const held = useRef<{ sig: string; keys: string[] } | null>(null);
  /** The batch is on its way: Save waits. The ref stops a second one before the screen has drawn that. */
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const fromId = ws.series.default_venue_id;
  const askFor = async (target: VenueTarget, dateWords: string, all: boolean): Promise<VenueAnswer> => {
    if (!changed) return { go: true, move: [] };
    const a = await venue.ask({ target, venueId, fromId, picked, dateWords, every: all ? ws : undefined });
    if (a.go === false && a.kept) onKeep?.();
    return a;
  };
  const askAll = () => askFor({ seriesId }, every ? 'every date' : 'this event', every);
  /** The whole form plus the dates that move with it: all or nothing. A retry of the same save carries the same keys. */
  const sendMoved = async (move: readonly OwnVenueDate[]): Promise<{ ok: true; version: number | null } | { ok: false; error: string | null; gated: boolean }> => {
    if (inFlight.current) return { ok: false, error: null, gated: false };
    inFlight.current = true;
    setSending(true);
    const sig = JSON.stringify([plan, version, move]);
    if (held.current?.sig !== sig) held.current = { sig, keys: [...plan, ...move].map(() => newIdempotencyKey()) };
    const keys = held.current.keys;
    try {
      const said = await runCommandBatch([
        ...plan.map((c, i) => envelope(seriesId, i === 0 ? version : null, c, keys[i])),
        ...move.map((d, i) => envelope(d.id, d.version, overrideCommand({ venue_id: null, city_id: null }), keys[plan.length + i])),
      ]);
      held.current = null;
      return { ok: true, version: said[plan.length - 1]?.new_version ?? null };
    } catch (e) {
      return { ok: false, error: gated(e, commandErrorMessage), gated: isOnboardingRefusal(e) };
    } finally {
      inFlight.current = false;
      setSending(false);
      void qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) });
      void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
      invalidatePublicEventCaches(qc);
    }
  };
  /** Wraps the "Which dates?" send: asked for the dates it is about, then sent as before. */
  const scopedSend = <F,>(send: (req: ScopedRequest, day: string | null, fields: F) => Promise<ScopedResult>) =>
    async (req: ScopedRequest, day: string | null, fields: F): Promise<ScopedResult> => {
      if (!('venue_id' in req.changes)) return send(req, day, fields);
      const one = req.scope === 'this_date' && req.occurrenceId ? req.occurrenceId : null;
      const a = one ? await askFor({ occurrenceId: one }, day ?? 'this date', false) : await askAll();
      if (a.go === false) return { ok: false, error: a.error, gated: false };
      if (!a.move.length) return send(req, day, fields);
      const r = await sendMoved(a.move);
      if (r.ok === false) return r;
      const done: ScopedDone = { reply: { appliedDates: [], keptDates: [], newVersion: r.version }, scope: 'all_dates', day: null, keptLine: '' };
      return { ok: true, done };
    };
  /** After a save: asks about the old flyer when the venue changed and the picture did not, then goes on. */
  const afterSave = (onDone: (words: string | null) => void, onAdd: () => void, occurrenceId?: string) => {
    if (!changed || coverChanged) { onDone(null); return; }
    void venue.offerFlyer({ target: occurrenceId ? { occurrenceId } : { seriesId }, fromId, onAdd, onDone });
  };
  return { askAll, sendMoved, sending, scopedSend, afterSave, node: venue.node };
}
