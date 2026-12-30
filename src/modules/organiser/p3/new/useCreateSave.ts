import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, type NavigateOptions } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { invalidatePublicEventCaches } from '../../shared/publicCache';
import { supabase } from '@/integrations/supabase/client';
import { addDaysToKey } from '@/lib/londonDate';
import { DATE_COMMANDS_MAX, ORGANISER_HOME_KEY, createSeriesCommand, setOrganisersCommand, type CommandResponse, type HomeOrganiser } from '../../shared/selfServeApi';
import * as api from '../../shared/selfServeApi';
import { PHOTO_TIMEOUT_MS, SAVE_TIMEOUT_MS, withTimeout } from '../../shared/venueAdd';
import { addDateCommand, envelope, moveDateCommand, newIdempotencyKey, uncancelCommand, upsertCommand, type OwnerCommand } from '../../shared/seriesCommands';
import { commandErrorMessage, isOnboardingRefusal } from '../../shared/selfServeErrors';
import * as city from '../../shared/createCity';
import * as media from '../../events/media';
import * as raffle from '../events/raffle/raffleApi';
import * as profile from '../../home/onboarding/golive/profileLeft';
import { repeatFailure } from '../model/repeat';
import { removeCommand } from '../data/eventPage';
import { P3_PATHS } from '../shell/paths';
import { useGatedCopy } from '../onboarding/gate';
import { DRAFT_STORE_KEY, RESULT_COPY, buildableKind, coverCommand, createPayload, dateStays, draftBlock, kindInfo, parseStoredDraft, pastEnd, savePlan, type CreateDraft, type CreateKind, type StepKey } from './model';
import { dropFlyer, flyerJobsDone, flyerLoading, isFlyerKept, noteUploaded, storedSeriesId, uploadedUrl } from './flyerStore';
import { isOnlyFor, readSeriesOrganisers, stillForLine } from './adminPicker';
import { EARLY_CREATE_DEBOUNCE_MS, isOffline, quotaMessage, shouldCreateNow, type QuotaMessage } from './serverDraft';

/**
 * Every request of a save has a time limit: a stalled one ends as a lost connection, so the save stops with Try again (which
 * replays the same key) and Back works again. Before, it stayed busy for ever.
 */
const LOST = 'Failed to fetch';
const limited = <A extends unknown[], R>(fn: (...a: A) => Promise<R>, ms = SAVE_TIMEOUT_MS, words = LOST) => async (...a: A): Promise<R> => {
  try { return await withTimeout(fn(...a), ms); } catch (e) {
    if (e instanceof Error && e.message === 'timeout') throw new TypeError(words);
    throw e;
  }
};
const runSeriesCommand = limited((...a: Parameters<typeof api.runSeriesCommand>) => api.runSeriesCommand(...a));
const runSeriesCommandKeepalive = limited((...a: Parameters<typeof api.runSeriesCommandKeepalive>) => api.runSeriesCommandKeepalive(...a));
const runOccurrenceCommand = limited((...a: Parameters<typeof api.runOccurrenceCommand>) => api.runOccurrenceCommand(...a));
const runDateCommands = limited((...a: Parameters<typeof api.runDateCommands>) => api.runDateCommands(...a), PHOTO_TIMEOUT_MS);
const collapseToOneDate = limited((...a: Parameters<typeof api.collapseToOneDate>) => api.collapseToOneDate(...a));
const fetchSeriesWorkspace = limited((...a: Parameters<typeof api.fetchSeriesWorkspace>) => api.fetchSeriesWorkspace(...a));
const readOrganisers = limited((...a: Parameters<typeof readSeriesOrganisers>) => readSeriesOrganisers(...a));
const resolveCreateCityId = limited((...a: Parameters<typeof city.resolveCreateCityId>) => city.resolveCreateCityId(...a));
const setRaffleSeries = limited((...a: Parameters<typeof raffle.setRaffleSeries>) => raffle.setRaffleSeries(...a));
const profileQuestionsLeft = limited((...a: Parameters<typeof profile.profileQuestionsLeft>) => profile.profileQuestionsLeft(...a));
// A failed photo shows the error's own words, so these are plain ones.
const uploadEventPicture = limited((...a: Parameters<typeof media.uploadEventPicture>) => media.uploadEventPicture(...a), PHOTO_TIMEOUT_MS, commandErrorMessage(new TypeError(LOST)));

/**
 * Runs the save plan (model.savePlan), one series_command_p5 per step, each against the version
 * the previous one returned (the create against none: it names a row that does not exist yet).
 * Every step keeps ONE idempotency key for the life of the screen, so Try again after a lost
 * reply replays instead of writing twice, and a step that landed is never sent again.
 *
 * Once the create has landed the draft exists: a later failure says what did not save, and offers
 * Try again (the remaining steps), Open the draft and Discard it (archived, removeCommand).
 */

export type SaveState =
  | { s: 'idle' }
  | { s: 'busy'; at: StepKey }
  /** Nothing exists on the server (the create failed). An onboarding refusal is not this: it opens the gate sheet (F-15). */
  | { s: 'failed'; message: string }
  /** The draft exists; these steps did not land. `message` is '' when the gate sheet is the answer, or after a reload (`reopened`). */
  | { s: 'partial'; message: string; left: StepKey[]; reopened?: true }
  /** The draft is saved; going live waits on the profile questions (P3's Review). */
  | { s: 'details' }
  | { s: 'discarding' }
  | { s: 'discardFailed' };

/** S2.2b: the early create landed in this tab (keys it carried, last fields sent), so a reload keeps the form (B2). */
export const EARLY_STORE_KEY = `${DRAFT_STORE_KEY}:early`;
const OWNER_STORE_KEY = `${DRAFT_STORE_KEY}:owner`;
/** The route kind a one-page draft was opened under (NewNightPage). */
export const ROUTE_STORE_KEY = `${DRAFT_STORE_KEY}:route`;
/** Another organiser's draft waits here, under that organiser's id, with everything kept beside it. */
const PARKED = `${DRAFT_STORE_KEY}@`;
const NO_PAGE = 'no-page';
export interface EarlyResume {
  seriesId: string; keys: string[]; sent: string | null;
  /** Save was running with a stored flyer still to upload: the steps that landed (and what each sent). A reload reopens the form to finish it. */
  coverLeft?: [StepKey, string | null][];
  /** A cover command went out (its reply may be lost): a flyer taken off since is cleared on the server too. */
  coverSent?: boolean;
  goLive?: boolean;
}

export function readEarlyResume(seriesId: string): EarlyResume | null {
  try {
    const r = JSON.parse(window.sessionStorage.getItem(EARLY_STORE_KEY) ?? 'null') as EarlyResume | null;
    return r && r.seriesId === seriesId && Array.isArray(r.keys) ? r : null;
  } catch { return null; }
}

/**
 * S2.2b B1: how an emptied key is sent. The server refuses null for default_passes (`[]` clears); null clears the rest (review 2963-r1 B1).
 * S2.6 S3: default_city_id is never sent as null (refused while a venue stays, rule city_follows_venue): an emptied city is left out.
 */
export const EMPTIED_VALUE: Record<string, null | []> = {
  default_passes: [], default_venue_id: null, default_start_date: null,
  default_ticket_url: null, default_description: null, payment_methods: null,
};

/**
 * S2.14 G3 (review 2978-r1): the keys every create carried, kept in this tab with the draft, so after a reload a create
 * whose reply was lost (read-back failed too) still clears a field emptied since. Only for the same series id.
 */
export const SENT_STORE_KEY = `${DRAFT_STORE_KEY}:sent`;

export function readSentKeys(seriesId: string): string[] {
  try {
    const r = JSON.parse(window.sessionStorage.getItem(SENT_STORE_KEY) ?? 'null') as { seriesId?: unknown; keys?: unknown } | null;
    // only keys a later send can clear: a name from an older deploy is dropped
    return r && r.seriesId === seriesId && Array.isArray(r.keys) ? r.keys.filter((k): k is string => Object.keys(EMPTIED_VALUE).includes(k as string)) : [];
  } catch { return []; }
}

/** P415 N3: only a RAISE is known to have rolled back; another coded error (a 5xx around the commit) may have landed. */
const isRolledBack = (e: unknown) => (e as { code?: unknown } | null | undefined)?.code === 'P0001';

/**
 * B80: a form left for another kind of the same draft may still be sending its last fields. The new form waits for that before
 * it reads the version or sends, so the two never meet as a version_conflict. `form` is the leaving form (it never waits for itself).
 */
const leavingSends = new Map<string, { form: object; sent: Promise<void> }>();
/** The longest the new form waits: a send whose reply never comes must not hold every later save. */
const LEAVING_WAIT_MS = 10_000;
/** A form left while its early create was still out, by series id: the admin picker waits for it before it moves the event. */
const leftCreates = new Map<string, Promise<void>>();

/** null = no such create; 'settled' = its reply came (stored `created` says whether a row exists); 'late' = still no reply. */
export function settleLeftCreate(seriesId: string): Promise<'settled' | 'late'> | null {
  const left = leftCreates.get(seriesId);
  if (!left) return null;
  return Promise.race([
    left.then(() => { leftCreates.delete(seriesId); return 'settled' as const; }),
    new Promise<'late'>((r) => { setTimeout(() => r('late'), LEAVING_WAIT_MS); }),
  ]);
}

function writeSentKeys(seriesId: string, keys: string[]) {
  try {
    if (keys.length) window.sessionStorage.setItem(SENT_STORE_KEY, JSON.stringify({ seriesId, keys }));
    else window.sessionStorage.removeItem(SENT_STORE_KEY);
  } catch { /* storage off: memory only, as before */ }
}

/** `only`: the draft that is finished or thrown away. A newer draft typed since (its save went on after the person left) is left alone. */
export function forgetStoredDraft(only?: string) {
  const kept = storedSeriesId();
  const gone = only ?? kept;
  if (gone) dropFlyer(gone);
  if (only && kept && kept !== only) return;
  try {    window.sessionStorage.removeItem(DRAFT_STORE_KEY); window.sessionStorage.removeItem(EARLY_STORE_KEY); window.sessionStorage.removeItem(SENT_STORE_KEY);
  } catch { /* storage off: nothing kept */ }
}

const besideDraft = () => [DRAFT_STORE_KEY, EARLY_STORE_KEY, SENT_STORE_KEY, ROUTE_STORE_KEY];

/** Puts the draft in hand away under a name; it can come back whole. */
function park(name: string) {
  const s = window.sessionStorage;
  s.setItem(`${PARKED}${name}`, JSON.stringify(besideDraft().map((k) => s.getItem(k))));
  besideDraft().forEach((k) => s.removeItem(k));
}

/**
 * A draft belongs to one organiser. Before a create screen for `organiserId` reads the draft in hand, one kept for another
 * organiser is put away under its own id, and this organiser's own (if any) comes back.
 * An admin's draft with no organiser on it is put away and not used: 'no-page'. An organiser's own older draft is used as before.
 */
export function claimDraftFor(organiserId: string | null, admin: boolean): 'no-page' | null {
  if (!organiserId) return null;
  try {
    const s = window.sessionStorage;
    const raw = s.getItem(DRAFT_STORE_KEY);
    const held = parseStoredDraft(raw);
    let left: 'no-page' | null = null;
    if (held && held.organiserId !== organiserId) {
      if (held.organiserId) park(held.organiserId);
      else if (admin) { park(NO_PAGE); left = 'no-page'; }
      else return null;
    } else if (raw) return null;
    const mine = s.getItem(`${PARKED}${organiserId}`);
    if (mine) {
      const was = JSON.parse(mine) as (string | null)[];
      besideDraft().forEach((k, i) => { if (typeof was[i] === 'string') s.setItem(k, was[i]); });
      s.removeItem(`${PARKED}${organiserId}`);
    }
    return left;
  } catch { return null; /* storage off: nothing kept */ }
}

/** The person chose another organiser for the draft in hand: it goes on under that one, with all that was typed. */
export function moveDraftTo(organiserId: string) {
  try {
    const kept = parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY));
    if (kept) window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...kept, organiserId }));
  } catch { /* storage off */ }
}

/**
 * Admin: the event already has its row on the server, so its organiser changes there first. Waits for the form's last send,
 * then sends the complete list. A lost reply is read back. Throws when the event is not (known to be) for that organiser now.
 */
export async function changeSeriesOrganiser(seriesId: string, organiserId: string): Promise<void> {
  const last = leavingSends.get(seriesId);
  if (last) await Promise.race([last.sent, new Promise<void>((r) => { setTimeout(r, LEAVING_WAIT_MS); })]);
  if (isOnlyFor(await readOrganisers(seriesId), organiserId)) return;
  const ws = await fetchSeriesWorkspace(seriesId);
  if (ws?.series?.id !== seriesId) throw new Error('series not found');
  try {
    await runSeriesCommand(envelope(seriesId, ws.series.version, setOrganisersCommand([organiserId]), newIdempotencyKey()));
  } catch (e) {
    if (isRolledBack(e) || !isOnlyFor(await readOrganisers(seriesId), organiserId)) throw e;
  }
}

/** Go live was stopped: the saved event is not (only) for the organiser on screen. */
class OrganiserMismatch extends Error {}

/** The typed draft in this tab is one person's: after an expired session, someone else signing in here never gets it, nor its flyer. */
export function claimStoredDraft(userId: string | null) {
  if (!userId) return;
  try {
    const was = window.sessionStorage.getItem(OWNER_STORE_KEY);
    if (was === userId) return;
    if (was) {
      forgetStoredDraft();
      Object.keys(window.sessionStorage).filter((k) => k.startsWith(PARKED)).forEach((k) => window.sessionStorage.removeItem(k));
    }
    window.sessionStorage.setItem(OWNER_STORE_KEY, userId);
  } catch { /* storage off: nothing kept */ }
}

/** Review 1 F1: once the create lands, the kept draft says so, so a remount opens that draft instead of creating it again. */
function rememberCreated(draft: CreateDraft, organiserId?: string) {
  try {
    // B80: the kind may have changed while the create was going: the stored copy of this same draft is the newer one
    const kept = parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY));
    const same = kept?.seriesId === draft.seriesId;
    // the person went on to another organiser meanwhile: this one is put away, so it is marked there
    const away = !same && kept?.organiserId && organiserId && kept.organiserId !== organiserId ? `${PARKED}${organiserId}` : null;
    if (away) {
      const was = JSON.parse(window.sessionStorage.getItem(away) ?? '[]') as (string | null)[];
      const mine = parseStoredDraft(was[0] ?? null);
      if (mine?.seriesId === draft.seriesId) window.sessionStorage.setItem(away, JSON.stringify([JSON.stringify({ ...mine, created: true }), ...was.slice(1)]));
      return;
    }
    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...(organiserId ? { organiserId } : {}), ...(same ? kept : draft), created: true }));
  } catch { /* storage off */ }
}

/** S2.2 (organiserDraftV2): the create sent as soon as there is a name. A refusal keeps every typed character. */
export type EarlyState =
  | { s: 'idle' }
  | { s: 'sending' }
  /** `synced`: the draft exists and only the fields sync was refused (S2.2b). */
  | { s: 'refused'; offline: boolean; quota: QuotaMessage; synced?: true };

/** The URL param that names a draft whose create landed (review 2 R2-2): only this screen, opened again, goes to it. */
export const LANDED_PARAM = 'sid';

/** S2.6 B3: prod caps a person at 100 commands a day, so the draft sync goes on hidden tab, on leaving, else at most once a minute. */
export const SYNC_EVERY_MS = 60_000;
/** S2.7 N3: the least gap between a send and a hidden-tab or page-hide send. */
export const HIDE_GAP_MS = 10_000;

/**
 * The format the SERVER holds for a draft row: what its create (or last landed sync) actually sent, by series id.
 * The server refuses a repeating row turned into `one_off` (format_needs_collapse), so the When sheet locks on this,
 * never on the draft's kind. Unknown (a reload) reads as the draft's own kind via `heldFormat`.
 */
const serverFormats = new Map<string, string>();
/** Notes the format; the returned function puts the previous note back (a create the server refused leaves no row). */
export const noteServerFormat = (seriesId: string, format: unknown): (() => void) => {
  const had = serverFormats.has(seriesId);
  const prev = serverFormats.get(seriesId);
  if (typeof format === 'string') serverFormats.set(seriesId, format);
  return () => { if (had && prev !== undefined) serverFormats.set(seriesId, prev); else serverFormats.delete(seriesId); };
};
export const forgetServerFormat = (seriesId: string) => { serverFormats.delete(seriesId); };
/** A format has been noted for this row (sent, or about to be): a repeating one locks even before the create's reply. */
export const hasNotedFormat = (seriesId: string): boolean => serverFormats.has(seriesId);
export const heldFormat = (d: { seriesId: string; kind: CreateKind }): string | null => serverFormats.get(d.seriesId) ?? kindInfo(d.kind)?.format ?? null;

const isResendable = (k: string) => k === 'sessions' || k === 'repeat' || k.startsWith('date:');

export function useCreateSave({ draft, cover, organiser, today, onCreated, earlyOn = false, resume = null, admin = null }: {
  draft: CreateDraft; cover: File | null; organiser: HomeOrganiser | null; today: string;
  /** S2.2: the switch organiserDraftV2. OFF = nothing is sent before Save. */
  earlyOn?: boolean;
  /** S2.2b: the form reopened after its early create landed (a reload): the create is done, the fields sync. */
  resume?: EarlyResume | null;
  /** An admin creating for a picked organiser: early drafts need no role, and going live checks whose event it is first. */
  admin?: { nameOf: (organiserId: string) => string | null } | null;
  /** The create landed: the screen keeps `created` in its draft (review 2 R2-1). */
  onCreated?: () => void;
}) {
  const navigate = useNavigate();
  // the latest draft, for a timer that fires after the render it was set in (the early create must not send a stale format)
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const location = useLocation();
  // S2.12 F2: the link as it is now (a create reply may land after Next moved the step)
  const locNow = useRef(location);
  locNow.current = location;
  const queryClient = useQueryClient();
  const keys = useRef(new Map<string, string>());
  // S2.2b `resume`: a reload after the early create; the row exists at an unknown version, so the first send reads it
  const done = useRef(new Set<StepKey>(resume ? ['create', ...(resume.coverLeft ?? []).map(([k]) => k)] : []));
  const version = useRef<number | null>(null);
  // Review 3073 F1: what each re-sendable step sent when it landed. It counts as done only while its command is unchanged.
  const landedCmd = useRef(new Map<StepKey, string>((resume?.coverLeft ?? []).flatMap(([k, sig]) => (sig ? [[k, sig] as const] : []))));
  const isDone = (p: { key: StepKey; command: unknown }) =>
    done.current.has(p.key) && (!isResendable(p.key) || landedCmd.current.get(p.key) === JSON.stringify(p.command));
  const coverUrl = useRef<string | null>(null);
  /** P423: the File behind `coverUrl`, whether a cover command went (the server may hold it), and the clears landed. */
  const coverFile = useRef<File | null>(null);
  const coverSent = useRef(!!resume?.coverSent);
  const coverClears = useRef(0);
  const cityId = useRef<string | null | undefined>(undefined);
  // review 1: one save at a time (F4), the Go live a retry repeats (F3), the version to read again after a failure (F6)
  const inFlight = useRef(false);
  const raffleSent = useRef(false);
  const lastGoLive = useRef(!!resume?.goLive);
  const stale = useRef(!!resume);
  // a Save that stopped before the flyer landed reopens where it was: saved, but not all of it
  const [bootPartial] = useState(() => (resume?.coverLeft ? {
    message: '',
    reopened: true as const,
    left: savePlan(draft, { organiserId: organiser?.id ?? '', today, hasCover: true, goLive: !!resume.goLive, coverUrl: null, cityId: null })
      .map((p) => p.key).filter((k) => k === 'cover' || !resume.coverLeft?.some(([was]) => was === k)),
  } : null));
  const [state, setStateNow] = useState<SaveState>(bootPartial ? { s: 'partial', ...bootPartial } : { s: 'idle' });
  // S2.2: the early create (switch ON). `earlyLanded`: the create was sent before Save, so Save first sends the fields
  // typed since as an upsert (`fieldsSent` is the last one that landed). A refusal stops the auto create until Try again.
  const [early, setEarlyNow] = useState<EarlyState>({ s: 'idle' });
  const earlyPending = useRef<Promise<void> | null>(null);
  const earlyBlocked = useRef(false);
  const earlyLanded = useRef(!!resume);
  const fieldsSent = useRef<string | null>(resume?.sent ?? null);
  /** The keys the early create carried: one emptied since is sent as null, so the server forgets it too. */
  const earlyKeys = useRef<string[]>(resume?.keys ?? []);
  /** S2.9 F2: the keys every create Save sent carried (a lost reply may have landed any of them). */
  // S2.14 G3: read back from this tab at boot (a reload after a lost create reply)
  const [bootSentKeys] = useState(() => readSentKeys(draft.seriesId));
  const createSentKeys = useRef<string[]>(bootSentKeys);
  /** S2.2b: the debounced fields sync in flight; Save waits for it (one write wins, the other is skipped as unchanged). */
  const syncing = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const runLatest = useRef<((goLive: boolean, to?: string) => Promise<void>) | null>(null);
  const syncLatest = useRef<((unload?: boolean) => Promise<void>) | null>(null);
  /** S2.13: the signed-in token, held in hand so a closing page can send without waiting on the auth lock. */
  const token = useRef<{ value: string; exp: number } | null>(null);
  const fieldsSeq = useRef(0);
  /** B80: the one date the server is known to hold (makeOneDate, or the create itself); any other is checked after its fields land. */
  const settledDate = useRef<string | null>(null);
  /** S2.6 B3: when the last draft command went (0 after a reload: unknown, so the first sync goes soon), and the one sync timer. */
  const lastSendAt = useRef(0);
  /** S2.8 B2: when the last hidden-tab send went; the hide gap counts from it only (not the create or a timer send). */
  const lastHideSendAt = useRef(0);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** S2.6: Discard started: the leave flush must not write to the archived draft. */
  const closing = useRef(false);
  /** S2.6 S4: the city the early create and the syncs carry, only ever the venue's city (resolved once per venue city name). */
  const venueCity = useRef<{ name: string; id: string | null } | null>(null);
  /** Save has started: from here a reload opens the draft's page and the debounced sync stops (code review). */
  const tookOver = useRef(false);
  /** Save itself made the row (no early create before it). */
  const madeBySave = useRef(false);
  // F-15: an onboarding refusal opens the shared gate sheet (what was typed stays), never this screen's own card
  const gated = useGatedCopy();
  /** The last partial state, so a refused Discard puts the screen back as it was. */
  const lastPartial = useRef<{ message: string; left: StepKey[] } | null>(bootPartial);
  const [coverUploaded, setCoverUploadedNow] = useState(false);
  // review r1 F1: the save goes on after the person leaves the screen, but never moves them or sets
  // state on the gone screen. Storage already holds `created: true`, so the next New event stays safe.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const setState = (next: SaveState) => { if (mounted.current) setStateNow(next); };
  const setEarly = (next: EarlyState) => { if (mounted.current) setEarlyNow(next); };
  /** The last fields sync did not land (the When sheet's Done asks). */
  const syncFailed = useRef(false);
  /** Saves and syncs going now, the waits before them included: the kinds cannot be picked meanwhile. */
  const [sending, setSending] = useState(0);
  const hold = async <T,>(p: Promise<T>): Promise<T> => {
    if (mounted.current) setSending((n) => n + 1);
    try { return await p; } finally { if (mounted.current) setSending((n) => n - 1); }
  };
  const setCoverUploaded = (next: boolean) => { if (mounted.current) setCoverUploadedNow(next); };
  const go = (to: string, options?: NavigateOptions) => { if (mounted.current) void navigate(to, options); };
  const seriesId = draft.seriesId;
  const created = () => done.current.has('create');

  /**
   * S2.14 G3: before a create send, its keys go into memory and into this tab's storage. The returned undo puts the
   * stored entry back as it was, for a create the server answered with a refusal and no row (never a lost reply).
   */
  const noteCreateKeys = (sentKeys: string[]) => {
    const before = readSentKeys(seriesId);
    createSentKeys.current = [...new Set([...createSentKeys.current, ...sentKeys])];
    writeSentKeys(seriesId, [...new Set([...before, ...sentKeys])]);
    // P415 N5: this screen may be gone by now; a newer draft's entry is left alone
    return () => { if (readSentKeys(seriesId).length) writeSentKeys(seriesId, before); };
  };

  // Review 3073 r2 N1: a landed re-sendable step forgets its keys, so a change back to an earlier value is a new command
  const forgetStepKeys = (step: string) => { for (const sig of [...keys.current.keys()]) if (sig.startsWith(`${step}|`)) keys.current.delete(sig); };
  const keyFor = (sig: string) => {
    let key = keys.current.get(sig);
    if (!key) { key = newIdempotencyKey(); keys.current.set(sig, key); }
    return key;
  };

  // F-33: every settle after a write (done, partial, discarded) also drops the stale public event page and calendar
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    invalidatePublicEventCaches(queryClient);
  };

  /** See leavingSends. What the leaving form sent is on the server: its version is read again, and a key it carried counts as held. */
  const afterLeavingForm = async () => {
    const was = leavingSends.get(seriesId);
    if (!was || was.form === syncing) return;
    await Promise.race([was.sent, new Promise<void>((r) => { setTimeout(r, LEAVING_WAIT_MS); })]);
    stale.current = true;
    earlyKeys.current = [...new Set([...earlyKeys.current, ...(readEarlyResume(seriesId)?.keys ?? [])])];
  };

  /** The series' version as the server has it now (a lost reply, a reply without new_version, a retry). Only THIS series counts (R2-3). */
  const reread = async () => {
    const ws = await fetchSeriesWorkspace(seriesId);
    if (!ws?.series?.id || ws.series.id !== seriesId) throw new Error('series not found');
    version.current = ws.series.version;
  };

  /** The create landed: mark it in storage, in the screen's draft and in this screen's URL (a reload opens the draft, R2-2). */
  const landed = () => {
    done.current.add('create');
    rememberCreated(draft, organiser?.id);
    if (!mounted.current) return;
    onCreated?.();
    const loc = locNow.current;
    const q = new URLSearchParams(loc.search);
    q.set(LANDED_PARAM, seriesId);
    go(`${loc.pathname}?${q.toString()}`, { replace: true });
  };

  /** P423: a photo changed or removed after it uploaded is forgotten, so the old one is never saved. */
  const dropStaleCover = () => {
    if (!coverFile.current || coverFile.current === cover) return;
    coverFile.current = null;
    coverUrl.current = null;
    done.current.delete('cover');
    setCoverUploaded(false);
  };
  useEffect(dropStaleCover, [cover]);

  /** P423: a photo removed after its cover command went is cleared on the server too. */
  const clearRemovedCover = async () => {
    if (!coverSent.current || cover) return;
    if (stale.current) { await reread(); stale.current = false; }
    const cmd = upsertCommand({ name: draft.name.trim(), default_cover_image_url: null });
    const res = await runSeriesCommand(envelope(seriesId, version.current, cmd, keyFor(`uncover|${coverClears.current}|${JSON.stringify(cmd)}`)));
    coverSent.current = false;
    coverClears.current += 1;
    if (typeof res?.new_version === 'number') version.current = res.new_version;
    else await reread();
  };

  /** One more command on the draft, at the version it has now. */
  const sendNow = async (cmd: OwnerCommand, sig: string) => {
    const res = await runSeriesCommand(envelope(seriesId, version.current, cmd, keyFor(sig)));
    if (typeof res?.new_version === 'number') version.current = res.new_version;
    else await reread();
  };

  type Dates = Awaited<ReturnType<typeof fetchSeriesWorkspace>>;
  const readDates = async (): Promise<Dates> => {
    const ws = await fetchSeriesWorkspace(seriesId);
    version.current = ws.series.version;
    return ws;
  };
  const isOn = (x: Dates['dates'][number]) => x.lifecycle_status === 'scheduled';
  /** One command on one date row, at that row's version. */
  const onRow = (row: Dates['dates'][number], cmd: OwnerCommand) =>
    runOccurrenceCommand(envelope(row.id, row.version, cmd, keyFor(`row|${row.id}|${row.version}|${JSON.stringify(cmd)}`)));

  /**
   * The first date holds a scheduled row, or this throws. A cancelled row there is brought back (the server takes neither an
   * add nor a move onto it); with no row there, a date the server already holds MOVES onto it, and only an event with none gets a new one.
   */
  const putFirstDateOn = async (ws: Dates): Promise<{ ws: Dates; keep: Dates['dates'][number] }> => {
    const to = draft.firstDate;
    const find = (w: Dates) => w.dates.find((x) => x.occurrence_date === to);
    const row = find(ws);
    if (row && isOn(row)) return { ws, keep: row };
    const old = ws.dates.find((x) => isOn(x) && x.occurrence_date >= today);
    if (row) await onRow(row, uncancelCommand());
    else if (old) await onRow(old, moveDateCommand(to));
    else await sendNow(addDateCommand(to), `one_date|${ws.series.version}|${to}`);
    const after = await readDates();
    const keep = find(after);
    if (!keep || !isOn(keep)) throw new Error('first date not found');
    return { ws: after, keep };
  };

  /**
   * B80: the night is one date, so the server ends with exactly that date on. A row that is already one date is checked too: its
   * upsert counts a cancelled row on the new date as present and leaves the event on the old one, so that row goes back to
   * repeating for a moment and is cut down again (the collapse only takes a repeating row). `check`: the row is one date already,
   * so nothing is sent when that date is the only one on (or the server holds none at all).
   */
  const makeOneDate = async (check: boolean) => {
    if (!draft.firstDate) return; // no date to keep yet: it goes with the first date
    const now = await readDates();
    const coming = now.dates.filter((x) => isOn(x) && x.occurrence_date >= today);
    if (check && (!now.dates.length || (coming.length === 1 && coming[0].occurrence_date === draft.firstDate))) {
      settledDate.current = draft.firstDate;
      return;
    }
    let { ws, keep } = await putFirstDateOn(now);
    if (ws.series.format === 'one_off' && ws.dates.some((x) => isOn(x) && x.id !== keep.id && x.occurrence_date >= today)) {
      noteServerFormat(seriesId, 'recurring');
      await sendNow(upsertCommand({ name: draft.name.trim(), format: 'recurring' }), `reopen|${ws.series.version}`);
      ({ ws, keep } = await putFirstDateOn(await readDates()));
    }
    if (ws.series.format !== 'one_off') { // else already done (its reply was lost)
      const res = await collapseToOneDate(seriesId, ws.series.version, keep.id, keyFor(`collapse|${ws.series.version}|${keep.id}`));
      if (typeof res?.new_version === 'number') version.current = res.new_version;
      else await reread();
    }
    noteServerFormat(seriesId, 'one_off');
    settledDate.current = draft.firstDate;
  };

  /**
   * B80: one date turned repeating keeps its old date rows on the server. Before the rule goes, a cancelled one the night now
   * runs on is brought back, and one that is no longer part of it MOVES onto the first of the night's own dates with no row
   * (organisers never delete a date: owner answer 20, as eventModel.savePlan does).
   */
  const moveOldDate = async () => {
    const ws = await readDates();
    if (ws.series.recurrence_rule || !draft.firstDate) return; // the rule landed: its dates are the server's own
    const coming = ws.dates.filter((x) => x.occurrence_date >= today);
    const taken = new Set(ws.dates.map((x) => x.occurrence_date));
    const stays = (day: string) => dateStays(draft, day) && !pastEnd(draft, day); // the night's own dates, up to its end
    for (const row of coming.filter((x) => !isOn(x) && stays(x.occurrence_date))) await onRow(row, uncancelCommand());
    for (const row of coming.filter((x) => isOn(x) && !stays(x.occurrence_date))) {
      let to = draft.firstDate;
      for (let i = 0; i < 366 && (taken.has(to) || !stays(to)); i += 1) to = addDaysToKey(to, 1);
      if (taken.has(to) || !stays(to)) break; // every chosen date is on already
      await onRow(row, moveDateCommand(to));
      taken.add(to);
    }
    // a move leaves its old date in removed_dates and the rule skips those, so each date of the night left there is added
    // back. Read after the moves: a row moved back onto one has cleared it. The read also takes the version they raised.
    const left = (await readDates()).series.removed_dates.filter((d) => d >= today && stays(d));
    for (const day of left) await sendNow(addDateCommand(day), `left|${version.current}|${day}`);
  };

  /** S2.2: after an early create, what was typed since goes as one upsert at the draft's version (skipped when unchanged). */
  const syncFields = async (unload = false) => {
    if (!earlyLanded.current) return;
    // S2.13: a closing page cannot wait on a city lookup or a version read (neither finishes), so it sends what it holds now
    // (review: a token near expiry or a venue city not looked up yet takes the normal send, which refreshes / looks up)
    const leaving = unload && !!heldToken() && !stale.current && heldCity() !== undefined;
    const payload = createPayload(draft, { cityId: leaving ? heldCity() ?? null : await draftCity() });
    // B1: an emptied key is cleared on the server too, each in the form the server takes (EMPTIED_VALUE);
    // S3: an emptied city is left out (never null)
    for (const k of earlyKeys.current) if (!(k in payload) && k !== 'default_city_id') payload[k] = k in EMPTIED_VALUE ? EMPTIED_VALUE[k] : null;
    const wholeSig = JSON.stringify(upsertCommand(payload));
    // B80: a repeating row never takes `one_off` on an upsert: the fields go without it, then makeOneDate turns the row
    const toOneDate = payload.format === 'one_off' && serverFormats.get(seriesId) === 'recurring';
    if (toOneDate) delete payload.format;
    const cmd = upsertCommand(payload);
    const sig = JSON.stringify(cmd);
    const finish = async () => {
      if (payload.format === 'recurring') settledDate.current = null;
      if (!toOneDate && (payload.format !== 'one_off' || settledDate.current === draft.firstDate)) return;
      await makeOneDate(!toOneDate);
      if (serverFormats.get(seriesId) === 'one_off') { fieldsSent.current = wholeSig; rememberEarly(); }
    };
    if (fieldsSent.current === sig || fieldsSent.current === wholeSig) return finish();
    // a repeating format may land even when the reply is lost, so it counts as held from the send
    // fix 6: a read-back that throws, or a send the server refuses, gives the note back (nothing was sent / nothing landed)
    const undoFormat = payload.format === 'recurring' ? noteServerFormat(seriesId, 'recurring') : null;
    if (stale.current) {
      try { await reread(); } catch (e) { undoFormat?.(); throw e; }
      stale.current = false;
    }
    // closeFlushKeysBeforeSend (P399 N7): the keys go in before the send, as a closing page (keepalive) never reaches the code
    // after its await; a key sent, or possibly sent, may be on the server, so one emptied later is cleared (as a lost reply)
    earlyKeys.current = [...new Set([...earlyKeys.current, ...Object.keys(payload)])];
    rememberEarly();
    // one key per send: a lost reply replays it; a send the server answered (landed or refused) is never reused,
    // so a value typed, undone and typed again is written again (code review)
    let res: Awaited<ReturnType<typeof runSeriesCommand>>;
    lastSendAt.current = Date.now();
    try {
      const env = envelope(seriesId, version.current, cmd, keyFor(`fields|${fieldsSeq.current}|${sig}`));
      const held = leaving ? heldToken() : null;
      res = await (held ? runSeriesCommandKeepalive(env, held) : runSeriesCommand(env));
    } catch (e) {
      if (isRolledBack(e)) undoFormat?.();
      if (!isOffline(e)) fieldsSeq.current += 1;
      // S1: a lost reply may have landed, so the server's fields are unknown: the next send always goes
      // S2.7 A1: the stored copy says so too, so a reload then still sends
      // S2.8 N3: the keys it carried may be on the server, so one emptied later is cleared too
      else { earlyKeys.current = [...new Set([...earlyKeys.current, ...Object.keys(payload)])]; fieldsSent.current = null; rememberEarly(); }
      // B80: the row is repeating and this screen did not know (a reload): now it does, so send again the way it takes
      if (payload.format === 'one_off' && /format_needs_collapse/.test(String((e as { message?: unknown } | null)?.message))) {
        noteServerFormat(seriesId, 'recurring');
        return syncFields();
      }
      throw e;
    }
    fieldsSeq.current += 1;
    fieldsSent.current = sig;
    noteServerFormat(seriesId, payload.format);
    // a key sent once is held on the server: emptied later, it is cleared too
    earlyKeys.current = [...new Set([...earlyKeys.current, ...Object.keys(payload)])];
    rememberEarly();
    if (typeof res?.new_version === 'number') version.current = res.new_version;
    else await reread();
    await finish();
  };

  /** Everything on this screen is on the server: nothing is being sent, the fields are the last ones sent, every other step landed. */
  const allSaved = (): boolean => {
    if (!created() || !organiser || state.s !== 'idle' || early.s !== 'idle' || syncing.current || earlyPending.current || draftBlock(draft, today)) return false;
    const city = heldCity();
    if (city === undefined || fieldsSent.current === null) return false;
    const payload = createPayload(draft, { cityId: city });
    for (const k of earlyKeys.current) if (!(k in payload) && k !== 'default_city_id') payload[k] = k in EMPTIED_VALUE ? EMPTIED_VALUE[k] : null;
    if (fieldsSent.current !== JSON.stringify(upsertCommand(payload))) return false;
    if (draft.raffle && !raffleSent.current) return false;
    if (!cover && coverSent.current) return false; // a flyer taken off since may still be on the server
    return savePlan(draft, { organiserId: organiser.id, today, hasCover: !!cover || !!coverUrl.current, goLive: false, coverUrl: coverUrl.current, cityId: city, sessionsLanded: done.current.has('sessions') })
      .every((p) => p.key === 'create' || isDone(p));
  };

  /** S2.2b: the early draft's sync state, kept in this tab so a reload resumes the form (cleared once Save takes over). */
  const rememberEarly = () => {
    const saving = tookOver.current || madeBySave.current;
    // Save took over: only a stored flyer still to upload keeps the form for a reload
    if (saving && !(cover && !done.current.has('cover') && isFlyerKept(cover, seriesId))) {
      try { if (readEarlyResume(seriesId)) window.sessionStorage.removeItem(EARLY_STORE_KEY); } catch { /* storage off */ }
      return;
    }
    const r: EarlyResume = saving
      ? { seriesId, keys: [...new Set([...earlyKeys.current, ...createSentKeys.current])], sent: fieldsSent.current, coverLeft: [...done.current].map((k) => [k, landedCmd.current.get(k) ?? null]), coverSent: coverSent.current, goLive: lastGoLive.current }
      : { seriesId, keys: earlyKeys.current, sent: fieldsSent.current, ...(resume?.coverLeft && { coverLeft: resume.coverLeft, coverSent: coverSent.current, goLive: lastGoLive.current }) };
    try { window.sessionStorage.setItem(EARLY_STORE_KEY, JSON.stringify(r)); } catch { /* storage off */ }
  };

  /** The city Save's create carries. S2.7 N1: the same rule as draftCity (only with a venue, only its city); the page's city was refused (city_follows_venue). */
  const ensureCity = async () => {
    cityId.current = await draftCity();
  };

  /** S2.6 S4: prod's city_follows_venue refuses a city that is not the venue's (on a create: no venue = no city), so the city goes only with its venue. */
  const draftCity = async (): Promise<string | null> => {
    const name = draft.venue ? draft.venue.cityName?.trim() ?? '' : '';
    if (!name) return null;
    if (venueCity.current?.name === name) return venueCity.current.id;
    let id: string | null = null;
    try { id = await resolveCreateCityId({ venueCityName: name, organiserCityId: null }); } catch { /* left out */ }
    // S2.8 N1: only a found city is kept; a failed lookup is tried again on the next send
    if (id) venueCity.current = { name, id };
    return id;
  };

  /** S2.13: the city a closing send carries without a lookup: null = none needed, undefined = not looked up yet. */
  const heldCity = (): string | null | undefined => {
    const name = draft.venue ? draft.venue.cityName?.trim() ?? '' : '';
    if (!name) return null;
    return venueCity.current?.name === name ? venueCity.current.id : undefined;
  };
  /** S2.13: the held token, only while it has more than 60 s left (an older one would be refused as expired). */
  const heldToken = (): string | null => (token.current && token.current.exp * 1000 - Date.now() > 60_000 ? token.current.value : null);

  /** S2.2b B2 / S2.6 B3: after the early create, the fields go on the triggers above (SYNC_EVERY_MS). A refusal keeps the typing. */
  const syncNow = (unload = false): Promise<void> => {
    // a change during a send: send again once it settles, with the draft as it is then (never two sends at once)
    if (syncing.current) { again.current = true; return syncing.current; }
    if (!earlyLanded.current || inFlight.current || tookOver.current || closing.current || earlyBlocked.current || draftBlock(draft, today)) return Promise.resolve();
    const p = (async () => {
      try {
        if (leavingSends.has(seriesId)) await afterLeavingForm();
        await syncFields(unload);
        syncFailed.current = false;
        setEarly({ s: 'idle' });
      } catch (e) {
        syncFailed.current = true;
        stale.current = true;
        // an onboarding refusal opens the gate sheet once; no auto sync until Try again
        if (gated(e, () => '') === null) { earlyBlocked.current = true; setEarly({ s: 'idle' }); return; }
        setEarly({ s: 'refused', offline: isOffline(e), quota: { kind: 'other', text: commandErrorMessage(e), showDeleteLink: false }, synced: true });
      } finally {
        syncing.current = null;
        if (again.current) { again.current = false; void syncLatest.current?.(); }
      }
    })();
    syncing.current = p;
    void hold(p);
    return p;
  };

  /** `to`: where a clean save lands instead of the event page (the Stripe-first price sheet sends the person to the Get paid hub). */
  const run = (goLive: boolean, to?: string): Promise<void> => hold(runNow(goLive, to));
  const runNow = async (goLive: boolean, to?: string): Promise<void> => {
    // a kept flyer is still being read (Save right after a reload): wait, then save with the render that has it
    const reading = flyerLoading(seriesId);
    if (reading) { await reading; return runLatest.current?.(goLive, to); }
    if (earlyPending.current) await earlyPending.current;
    // S2.6 S2: a queued sync starts as the one in flight settles, so wait until none is left (one write, never two at one version)
    while (syncing.current) await syncing.current;
    if (leavingSends.has(seriesId)) await afterLeavingForm();
    if (!organiser || inFlight.current) return;
    dropStaleCover();
    const hasCover = !!cover || !!coverUrl.current;
    const base = { organiserId: organiser.id, today, hasCover, goLive };
    const probe = savePlan(draft, { ...base, coverUrl: coverUrl.current, cityId: cityId.current ?? null, sessionsLanded: done.current.has('sessions') });
    if (!probe.length) {
      // Untouched, blocked, or Go live off: nothing is sent. A draft that exists is finished on its page (R2-5).
      if (created()) {
        // S2.2: an early draft is not left with what was typed unsent: a blocked draft stays here (its reason shows)
        if (earlyLanded.current) {
          if (draftBlock(draft, today)) return;
          // P426: typed fields that would not save are said too, never left behind in silence
          try { await syncFields(); } catch (e) {
            stale.current = true;
            lastPartial.current = { message: gated(e, () => commandErrorMessage(e)) ?? '', left: ['create'] };
            setState({ s: 'partial', ...lastPartial.current });
            return;
          }
        }
        // P425: a removed flyer that would not clear is said, never left on the draft in silence
        try { await clearRemovedCover(); } catch (e) {
          stale.current = true;
          lastPartial.current = { message: commandErrorMessage(e), left: ['cover'] };
          setState({ s: 'partial', ...lastPartial.current });
          return;
        }
        forgetStoredDraft(seriesId);
        go(P3_PATHS.event(seriesId), { replace: true, state: { p3Toast: RESULT_COPY.finishThere } });
      }
      return;
    }
    inFlight.current = true;
    lastGoLive.current = goLive;
    let undoKeys: (() => void) | null = null;
    // R2-4: until a step runs, a failure is about the first step not saved yet (never "the photo" by default)
    let left: StepKey[] = probe.filter((p) => !isDone(p)).map((p) => p.key);
    let at: StepKey = left[0] ?? 'create';
    let plan: ReturnType<typeof savePlan> = probe;
    setState({ s: 'busy', at });
    try {
      if (created() && stale.current) {
        await reread();
        stale.current = false;
      }
      await ensureCity();
      plan = savePlan(draft, { ...base, coverUrl: coverUrl.current, cityId: cityId.current ?? null, sessionsLanded: done.current.has('sessions') });
      left = plan.filter((p) => !isDone(p)).map((p) => p.key);
      // S2.2: the create went early with the name; what was typed since goes now
      if (earlyLanded.current) {
        at = 'create';
        await syncFields();
        if (draft.hadOneDate && kindInfo(draft.kind)?.format === 'recurring') await moveOldDate();
        // Save takes over from here: a reload during or after it opens the draft's page, as before
        tookOver.current = true;
      }
      if (created()) rememberEarly();
      await clearRemovedCover();
      for (const step of plan) {
        if (isDone(step)) continue;
        at = step.key;
        if (step.key === 'cover') {
          // F-15: only now, with the draft on the server, does the photo go to storage
          setState({ s: 'busy', at });
          // a flyer picked just before Save may still be going into storage: note it for a reload once it is there
          void flyerJobsDone().then(() => { if (inFlight.current && mounted.current) rememberEarly(); });
          if (!coverUrl.current && cover) {
            coverUrl.current = uploadedUrl(cover, seriesId) ?? await uploadEventPicture(seriesId, cover);
            noteUploaded(cover, seriesId, coverUrl.current);
            coverFile.current = cover;
            setCoverUploaded(true);
          }
          if (coverUrl.current) {
            const cmd = coverCommand(draft, coverUrl.current);
            coverSent.current = true;
            rememberEarly();
            const res = await runSeriesCommand(envelope(seriesId, version.current, cmd, keyFor(`cover|${JSON.stringify(cmd)}`)));
            if (typeof res?.new_version === 'number') version.current = res.new_version;
            else await reread();
          }
          done.current.add('cover');
          // confirmed on the event: only now does the kept flyer go
          dropFlyer(seriesId);
          rememberEarly();
          left = left.filter((k) => k !== 'cover');
          continue;
        }
        if (!step.command) continue;
        // S2.8 N1: a Venue whose city did not resolve never goes live (prod refuses it at the last step): stop here with the
        // connection card; Try again looks the city up again and writes it with the fields first
        if (step.key === 'live' && draft.venue?.cityName?.trim() && !cityId.current) {
          earlyLanded.current = true; fieldsSent.current = null;
          throw new TypeError('Failed to fetch');
        }
        if (step.key === 'live' && admin) {
          const ids = await readOrganisers(seriesId);
          if (!isOnlyFor(ids, organiser.id)) throw new OrganiserMismatch(stillForLine(ids.map((id) => admin.nameOf(id) ?? 'another organiser').join(' and ') || 'nobody'));
        }
        if (step.key === 'live' && (await profileQuestionsLeft(seriesId))) {
          refresh();
          setState({ s: 'details' });
          return;
        }
        setState({ s: 'busy', at });
        // Every extra date still to add goes in one all-or-nothing call
        const dates = step.key.startsWith('date:') ? plan.filter((p) => p.key.startsWith('date:') && p.command && !isDone(p)).slice(0, DATE_COMMANDS_MAX) : [];
        if (dates.length > 1) {
          let answers: CommandResponse[];
          try {
            // each date raises the event's version, so only the first can name the one it was read at
            answers = await runDateCommands(dates.map((p, i) => envelope(seriesId, i === 0 ? version.current : null, p.command!, keyFor(`${p.key}|${JSON.stringify(p.command)}`))));
          } catch (e) {
            at = dates[(e as { batchIndex?: number } | null)?.batchIndex ?? 0]?.key ?? at;
            throw e;
          }
          for (const p of dates) {
            done.current.add(p.key);
            landedCmd.current.set(p.key, JSON.stringify(p.command));
            forgetStepKeys(p.key);
          }
          left = left.filter((k) => !dates.some((p) => p.key === k));
          const last = answers[answers.length - 1]?.new_version;
          if (typeof last === 'number') version.current = last;
          else await reread();
          continue;
        }
        const key = keyFor(`${step.key}|${JSON.stringify(step.command)}`);
        if (step.key === 'create') {
          const cp = createPayload(draft, { cityId: cityId.current ?? null });
          const undoFormat = cp.format === 'recurring' ? noteServerFormat(seriesId, 'recurring') : null;
          const undoCreateKeys = noteCreateKeys(Object.keys(cp));
          undoKeys = () => { undoCreateKeys(); undoFormat?.(); };
        }
        const res = await runSeriesCommand(envelope(seriesId, step.key === 'create' ? null : version.current, step.command, key));
        if (step.key === 'create') { madeBySave.current = true; landed(); rememberEarly(); }
        done.current.add(step.key);
        landedCmd.current.set(step.key, JSON.stringify(step.command));
        if (isResendable(step.key)) forgetStepKeys(step.key);
        left = left.filter((k) => k !== step.key);
        if (typeof res?.new_version === 'number') version.current = res.new_version;
        else await reread();
      }
      // RAFFLE card: once, after the create landed. A failure never fails the save: it changes the toast only.
      let raffleFailed = false;
      if (draft.raffle && !raffleSent.current) {
        raffleSent.current = true;
        try { if (!(await setRaffleSeries(seriesId, true))) raffleFailed = true; } catch { raffleFailed = true; }
      }
      forgetStoredDraft(seriesId);
      refresh();
      go(to ?? P3_PATHS.event(seriesId), { replace: true, state: { p3Toast: raffleFailed ? RESULT_COPY.raffleFailed : goLive ? RESULT_COPY.live : RESULT_COPY.savedDraft } });
    } catch (e) {
      const refused = isOnboardingRefusal(e);
      const words = e instanceof OrganiserMismatch ? e.message : at === 'cover' && !refused ? (e instanceof Error ? e.message : commandErrorMessage(e)) : at === 'repeat' ? repeatFailure(e) : commandErrorMessage(e);
      const message = gated(e, () => words) ?? '';
      // Review 3073 r2 A1: the reply may be lost with the server holding this content, so the next send always goes
      if (isResendable(at)) landedCmd.current.delete(at);
      // F2: the create may have landed with its reply lost. If the row is there, it is a draft that needs finishing.
      if (at === 'create' && !created() && !refused) {
        try {
          await reread();
          landed();
          // S2.8 B1: the row may hold an earlier create's values, so Try again writes the fields ('create' stays in left, below)
          earlyLanded.current = true; fieldsSent.current = null;
          // S2.9 F2: what a lost create carried may be on the server, so one emptied since is cleared too (as S2.8 N3)
          earlyKeys.current = [...new Set([...earlyKeys.current, ...createSentKeys.current])];
          madeBySave.current = true;
          rememberEarly();
          left = plan.filter((p) => !isDone(p)).map((p) => p.key);
        } catch { /* no row: nothing was saved */ }
      }
      // S2.14 G3: the server refused this create and no row exists: its keys are not kept for a later row
      if (at === 'create' && !created() && isRolledBack(e)) undoKeys?.();
      // a refused create: nothing exists, the form stays as typed under the gate sheet
      if (!created()) setState(refused ? { s: 'idle' } : { s: 'failed', message });
      else {
        stale.current = true;
        if (mounted.current) rememberEarly();
        refresh();
        // S2.2: the fields upsert failed, so "the event" (its details) is named too
        if (at === 'create' && earlyLanded.current && !left.includes('create')) left = ['create', ...left];
        lastPartial.current = { message, left: left.length ? left : [at] };
        setState({ s: 'partial', ...lastPartial.current });
      }
    } finally {
      inFlight.current = false;
    }
  };

  /**
   * S2.2: the create alone, as soon as shouldCreateNow holds (switch ON). Built like Save's create step (same city
   * rule, same key scheme), so the same command replays under one key. A lost reply reads the row back; a refusal
   * keeps the form as typed.
   */
  const earlyCreate = (): Promise<void> => {
    if (earlyPending.current) return earlyPending.current;
    if (!organiser || inFlight.current || created() || !buildableKind(draftRef.current.kind)?.format) return Promise.resolve();
    const go1 = async () => {
      setEarly({ s: 'sending' });
      const cityId = await draftCity();
      // read the draft AFTER the wait: a type changed meanwhile must not send the old format
      const payload = createPayload(draftRef.current, { cityId });
      const cmd = createSeriesCommand(payload, organiser.id);
      const key = keyFor(`create|${JSON.stringify(cmd)}`);
      // a repeating format may land even when the reply is lost, so it counts as held from the send (fix 4)
      const undoFormat = payload.format === 'recurring' ? noteServerFormat(seriesId, 'recurring') : null;
      // S2.7 A2: `answered` = the create's own reply came; else the row may hold an earlier create, so the next send always goes
      // S2.10 G1: a lost reply keeps every key a create carried (this one and earlier ones), never only this payload's
      const sentFields = (answered = true) => {
        noteServerFormat(seriesId, payload.format);
        earlyKeys.current = answered ? Object.keys(payload) : [...new Set([...earlyKeys.current, ...createSentKeys.current])];
        fieldsSent.current = answered ? JSON.stringify(upsertCommand(payload)) : null;
        settledDate.current = answered && typeof payload.default_start_date === 'string' ? payload.default_start_date : null;
        rememberEarly();
      };
      // S2.10 G1: like Save's create step, the keys go in before the send (a lost reply may have landed them)
      // S2.14 G3: and into this tab's storage, so a reload keeps them
      const undoKeys = noteCreateKeys(Object.keys(payload));
      lastSendAt.current = Date.now();
      try {
        const res = await runSeriesCommand(envelope(seriesId, null, cmd, key));
        if (typeof res?.new_version === 'number') version.current = res.new_version;
        else await reread();
        earlyLanded.current = true;
        // what the create carried is on the server: Save sends the fields again only once they change
        sentFields();
        landed();
        setEarly({ s: 'idle' });
      } catch (e) {
        if (!isOnboardingRefusal(e)) {
          try {
            await reread();
            earlyLanded.current = true;
            sentFields(false);
            landed();
            setEarly({ s: 'idle' });
            return;
          } catch { /* no row: nothing was saved */ }
        }
        // S2.14 G3: the server refused this create and no row exists: its keys are not kept for a later row
        if (isRolledBack(e)) { undoKeys(); undoFormat?.(); }
        // offline: the next change to the name tries again by itself; a server refusal waits for Try again
        earlyBlocked.current = !isOffline(e);
        // F-15: an onboarding refusal opens the shared gate sheet (the typing kept), never this card
        if (gated(e, () => '') === null) { setEarly({ s: 'idle' }); return; }
        setEarly({ s: 'refused', offline: isOffline(e), quota: quotaMessage(e) });
      } finally {
        earlyPending.current = null;
      }
    };
    earlyPending.current = go1();
    return earlyPending.current;
  };

  /** Try again on a refused early create: the same key while the name is unchanged. */
  const retryEarly = () => { earlyBlocked.current = false; return created() ? syncNow() : earlyCreate(); };

  /**
   * The When sheet's Done: sends the draft as it is now and says whether it reached the server. True with nothing to send
   * (no name yet, or another row still has a problem the page shows): the draft then stays in this tab, as before.
   */
  const saveNow = async (): Promise<boolean> => {
    // the change just committed is in the next render, and so is the sync that carries it
    await new Promise((r) => { setTimeout(r, 0); });
    if (earlyPending.current) await earlyPending.current;
    if (!created() && !shouldCreateNow(draftRef.current, organiser, earlyOn, !!admin)) return true;
    earlyBlocked.current = false;
    if (!created()) await earlyCreate();
    if (!created()) return false;
    syncFailed.current = false;
    await syncLatest.current?.();
    while (syncing.current) await syncing.current;
    return !syncFailed.current;
  };

  const wantEarly = shouldCreateNow(draft, organiser, earlyOn, !!admin);
  useEffect(() => {
    if (!wantEarly || earlyBlocked.current || created()) return;
    const id = setTimeout(() => { void earlyCreate(); }, EARLY_CREATE_DEBOUNCE_MS);
    return () => clearTimeout(id);
    // the name is the trigger: each keystroke restarts the wait
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantEarly, draft.name]);

  useEffect(() => { syncLatest.current = syncNow; });
  // S2.6 B3: once the early create landed, a change syncs at most once a minute (one timer, never restarted by typing),
  // at least 800 ms after the change; the first one after a reload goes then too (what reached the server is unknown)
  useEffect(() => {
    if (!earlyOn || !earlyLanded.current || syncTimer.current) return;
    const wait = Math.max(EARLY_CREATE_DEBOUNCE_MS, lastSendAt.current + SYNC_EVERY_MS - Date.now());
    syncTimer.current = setTimeout(() => { syncTimer.current = null; void syncLatest.current?.(); }, wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earlyOn, draft]);
  // S2.6 B3 + N1: the tab hidden (or the page going away) and leaving the screen send now; a row problem still sends nothing
  useEffect(() => {
    if (!earlyOn) return;
    // S2.13: a hidden tab or a closing page sends with keepalive (`unload`): a normal send is cancelled as the page goes
    const flush = (unload = false) => {
      if (syncTimer.current) { clearTimeout(syncTimer.current); syncTimer.current = null; }
      return syncLatest.current?.(unload);
    };
    let authSub: { unsubscribe: () => void } | null = null;
    try {
      authSub = supabase.auth?.onAuthStateChange((_e, s) => {
        token.current = s?.access_token && s.expires_at ? { value: s.access_token, exp: s.expires_at } : null;
      })?.data?.subscription ?? null;
    } catch { /* no auth client: the closing send falls back to the normal one */ }
    // S2.7 N3 / S2.8 B2: a hidden tab or page hide waits HIDE_GAP_MS after the last hidden-tab send (the timer stays); leaving
    // and Save always send. A page really unloading (pagehide, persisted false) is leaving: no unmount follows, so it sends now
    // S2.9 F1: the gap holds while the hide's flush runs, and stays only if a send really went (or one was already going)
    // S2.10 N1: a send already going counts only if the hide queued one more after it (all are waited for)
    // S2.10 N2: a hide inside the gap while its flush still runs is queued; it goes if that flush gives the gap back
    let live = true;
    let hidePending = false;
    let hideAgain = false;
    const onHide = () => {
      const now = Date.now();
      if (now - lastHideSendAt.current < HIDE_GAP_MS) { if (hidePending) hideAgain = true; return; }
      const gapBefore = lastHideSendAt.current;
      const sendBefore = lastSendAt.current;
      lastHideSendAt.current = now;
      hidePending = true;
      void (async () => {
        try {
          await flush(true);
          while (syncing.current) await syncing.current;
        } catch { /* a failed send still gives the gap back below when nothing went */ }
        hidePending = false;
        const again2 = hideAgain;
        hideAgain = false;
        if (lastSendAt.current !== sendBefore || lastHideSendAt.current !== now) return;
        lastHideSendAt.current = gapBefore;
        if (again2 && live) onHide();
      })();
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') onHide(); };
    let closed = false;
    const onPageHide = (e: Event) => { if ((e as PageTransitionEvent).persisted === false) { closed = true; void flush(true); } else onHide(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      live = false;
      authSub?.unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      void flush();
      if (!closed && earlyPending.current) leftCreates.set(seriesId, earlyPending.current);
      if (closed || !syncing.current) return;
      const entry = { form: syncing, sent: (async () => { while (syncing.current) await syncing.current; })() };
      leavingSends.set(seriesId, entry);
      void entry.sent.finally(() => { if (leavingSends.get(seriesId) === entry) leavingSends.delete(seriesId); });
    };
    // one series id for the life of the form
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earlyOn]);

  /** Try again after a partial save: the same request, Go live included when it was asked (F3). */
  runLatest.current = run;
  const retry = () => run(lastGoLive.current);

  /** The draft is archived (draft -> archived is an owner move); hard delete is the team's. */
  const discard = async (): Promise<void> => {
    if (!created() || inFlight.current) return;
    inFlight.current = true;
    closing.current = true;
    setState({ s: 'discarding' });
    try {
      // F6: after a failure the version may have moved; read it, and go on with ours when the read fails
      if (stale.current) await reread().catch(() => undefined);
      const command = removeCommand();
      const res = await runSeriesCommand(envelope(seriesId, version.current, command, keyFor(`discard|${JSON.stringify(command)}`)));
      if (typeof res?.new_version === 'number') version.current = res.new_version;
      forgetStoredDraft(seriesId);
      refresh();
      go(P3_PATHS.events, { replace: true, state: { p3Toast: RESULT_COPY.discarded } });
    } catch (e) {
      stale.current = true;
      closing.current = false;
      // F-15: a refused Discard (the gate flipped on after the create) opens the gate sheet, not "check your connection"
      if (gated(e, () => '') === null) setState(lastPartial.current ? { s: 'partial', ...lastPartial.current, message: '' } : { s: 'idle' });
      else setState({ s: 'discardFailed' });
    } finally {
      inFlight.current = false;
    }
  };

  return { state, sending: sending > 0 || early.s === 'sending', run, retry, discard, coverUploaded, early, retryEarly, saveNow, allSaved };
}
