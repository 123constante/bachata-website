// The admin festival screens' writes. Every one goes through the existing command doors, against the version last read.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { EventWorkspace } from '../../events/eventModel';
import { goLiveCheckQueryKey } from '../../shared/goLiveCheck';
import { invalidatePublicEventCaches } from '../../shared/publicCache';
import { eventWorkspaceQueryKey } from '../../shared/runCommands';
import { supabase } from '@/integrations/supabase/client';
import { ORGANISER_HOME_KEY, createSeriesCommand, runBulkCommand, runSeriesCommand } from '../../shared/selfServeApi';
import { commandErrorMessage, isNetworkFailure, isServerRefusal, isVersionConflict } from '../../shared/selfServeErrors';
import {
  SERIES_TIMEZONE, bulkShiftCommand, envelope, newIdempotencyKey, newSeriesId, setProgramCommand, upsertCommand, type BulkCommand, type OwnerCommand,
} from '../../shared/seriesCommands';
import { londonDaysBetweenKeys } from '@/lib/londonDate';
import { blankDays, dayWord, firstDayOf, type NewState } from './festivalModel';

const NO_SIGNAL = 'Not saved. Check your connection, then try again.';
const STALE = 'Not saved. Someone else changed this festival. Their changes are loaded now, so check and try again.';
export const notSaved = (e: unknown): string => (isNetworkFailure(e) ? NO_SIGNAL : isVersionConflict(e) ? STALE : `Not saved. ${commandErrorMessage(e)}`);

type AnyCommand = OwnerCommand | BulkCommand;
const isBulk = (c: AnyCommand): c is BulkCommand => c.kind === 'occurrence.bulk_shift' || c.kind === 'occurrence.bulk_cancel';
const send = (id: string, version: number, c: AnyCommand, key: string) =>
  (isBulk(c) ? runBulkCommand(id, version, c, key) : runSeriesCommand(envelope(id, version, c, key)));

interface SaveResult { ok: boolean; /** Not sent: another save was still running. */ busy?: boolean; stale?: boolean; error?: unknown }

/**
 * One save at a time. `typed` names what the person asked for: asking for the same thing again after a lost answer sends
 * the very same command and key, so it can never land twice. The page is read again before the next save may start.
 */
export function useFestivalSave(seriesId: string) {
  const qc = useQueryClient();
  const running = useRef(false);
  const lost = useRef<{ typed: string; version: number; command: AnyCommand; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const wsKey = eventWorkspaceQueryKey(seriesId);
  const reload = () => qc.invalidateQueries({ queryKey: wsKey });
  const save = async (typed: string, build: (ws: EventWorkspace) => AnyCommand | null): Promise<SaveResult> => {
    if (running.current) return { ok: false, busy: true };
    running.current = true;
    setBusy(true);
    try {
      let go = lost.current?.typed === typed ? lost.current : null;
      if (!go) {
        const ws = qc.getQueryData<EventWorkspace>(wsKey);
        const command = ws ? build(ws) : null;
        if (!ws || !command) return { ok: true };
        go = { typed, version: ws.series.version, command, key: newIdempotencyKey() };
      }
      lost.current = go;
      await send(seriesId, go.version, go.command, go.key);
      lost.current = null;
      void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
      void qc.invalidateQueries({ queryKey: goLiveCheckQueryKey(seriesId) });
      invalidatePublicEventCaches(qc);
      await reload();
      return { ok: true };
    } catch (error) {
      if (isServerRefusal(error)) lost.current = null; // anything else (no signal, a gateway timeout) may have landed
      const stale = isVersionConflict(error);
      if (stale) await reload();
      return { ok: false, stale, error };
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { save, busy };
}

/** Every series.upsert needs the name the page was read with. */
export const upsertFor = (ws: EventWorkspace, payload: Record<string, unknown>): OwnerCommand => upsertCommand({ name: ws.series.name, ...payload });

const dateRow = (ws: EventWorkspace) => ws.dates.find((d) => d.lifecycle_status === 'scheduled');
/**
 * Why the first day cannot move, or null. The server moves only date rows from today on; for an earlier one it changes
 * nothing and still says yes, so the move is never offered then. (A draft takes a new first day whatever its old one was.)
 */
export function moveBlock(ws: EventWorkspace, today: string): string | null {
  const row = dateRow(ws);
  if (ws.series.lifecycle_status === 'draft' || !row || row.occurrence_date >= today) return null;
  return `It started on ${dayWord(row.occurrence_date)}, so its first day cannot move now. For new dates, copy it.`;
}

/**
 * Move the first day: the server moves the date row, the programme and the pass days. A draft takes its new first day; any
 * other festival has a date row that series.upsert does not move, so that row is moved and the first day follows it.
 */
export function moveCommand(ws: EventWorkspace, to: string): AnyCommand | null {
  const first = firstDayOf(ws);
  if (!first || first === to) return null;
  const row = dateRow(ws);
  if (ws.series.lifecycle_status === 'draft' || !row) return upsertFor(ws, { default_start_date: to });
  return bulkShiftCommand([row.id], londonDaysBetweenKeys(first, to));
}

/** One copy = one of these. It stays until the copy is whole, so a retry finishes that copy and never makes a second. */
export interface CopyRun { to: string; copy: string; rest: string; id: string | null }
export const newCopyRun = (to: string): CopyRun => ({ to, copy: newIdempotencyKey(), rest: newIdempotencyKey(), id: null });
/** series.duplicate with the date moved: the server copies the programme and passes onto the new dates. */
async function duplicateOnto(seriesId: string, shiftDays: number, key: string): Promise<string> {
  const { data, error } = await supabase.rpc('admin_duplicate_event_p5', { p_envelope: {
    target_id: seriesId, idempotency_key: key, command: { kind: 'series.duplicate', payload: { copy_dates: true, shift_days: shiftDays } },
  } });
  if (error) throw error;
  const id = (data as { data?: { new_series_id?: unknown } } | null)?.data?.new_series_id;
  if (typeof id !== 'string') throw new Error('copy: no new event id');
  return id;
}

export async function runCopy(ws: EventWorkspace, run: CopyRun): Promise<string> {
  const first = firstDayOf(ws) ?? run.to;
  run.id ??= await duplicateOnto(ws.series.id, londonDaysBetweenKeys(first, run.to), run.copy);
  // What the server's copy leaves out for an admin.
  const rest = {
    ...(ws.gallery.length ? { default_gallery: ws.gallery } : {}),
    ...(ws.videoUrls.length ? { default_video_urls: ws.videoUrls } : {}),
    ...(ws.series.payment_methods ? { payment_methods: ws.series.payment_methods } : {}),
  };
  if (Object.keys(rest).length) await runSeriesCommand(envelope(run.id, 1, upsertCommand({ name: `Copy of ${ws.series.name}`, ...rest }), run.rest));
  return run.id;
}

// ---- create ----

/** Under the New event prefix, so sign-out clears it (lib/personScopedStorage). */
const STORE = 'p3-create-draft:festival';
/**
 * The typed form, the id the festival will have and the flyer as a data address. `sent` is the create exactly as it went out,
 * from the first try whose answer is not a refusal: it may be on the server, so only that same command may go to this id again.
 * `made`: the server said yes, so the draft is edited on its own page from then on, never from this form.
 */
export interface Kept { form: NewState; seriesId: string; flyer: string | null; sent: { command: OwnerCommand; key: string } | null; made: boolean }
const BLANK: NewState = { name: '', who: '', first: '', last: '', place: '', link: '', flyer: false };
export const blankKept = (): Kept => ({ form: BLANK, seriesId: newSeriesId(), flyer: null, sent: null, made: false });
export function readKept(): Kept {
  try {
    const k = JSON.parse(window.sessionStorage.getItem(STORE) ?? 'null') as Kept | null;
    if (k && typeof k.seriesId === 'string' && k.form) return { ...blankKept(), ...k, form: { ...BLANK, ...k.form, busy: undefined, flyer: !!k.flyer } };
  } catch { /* storage off or an old shape: start blank */ }
  return blankKept();
}
export function writeKept(k: Kept): void {
  try { window.sessionStorage.setItem(STORE, JSON.stringify(k)); } catch {
    // Too big with the picture: the typed words matter more.
    try { window.sessionStorage.setItem(STORE, JSON.stringify({ ...k, flyer: null })); } catch { /* storage off */ }
  }
}
/** Only what this festival kept: a form started over meanwhile stays. */
export function clearKept(seriesId: string): void { try { if (readKept().seriesId === seriesId) window.sessionStorage.removeItem(STORE); } catch { /* storage off */ } }

/**
 * Makes the draft on ONE id chosen up front: the festival, then its empty days, then its flyer. A try whose answer was lost is
 * repeated as the very same command and key, so it lands once and never writes other typed values over it. Once the festival is
 * made (`k.made`) nothing here runs on it again: its days may have been filled in since, and blank days would wipe them.
 */
export async function createFestival(k: Kept, cityId: string | null, upload: (seriesId: string, flyer: string) => Promise<string>): Promise<void> {
  const { form, seriesId } = k;
  const again = k.sent !== null;
  // A form started over meanwhile owns the store now.
  const keep = () => { if (readKept().seriesId === seriesId) writeKept(k); };
  k.sent ??= { key: newIdempotencyKey(), command: createSeriesCommand({
    name: form.name.trim(), format: 'festival', timezone: SERIES_TIMEZONE, default_start_date: form.first,
    default_ticket_url: form.link.trim(), default_venue_id: form.placeId ?? null, default_city_id: cityId,
  }, form.who) };
  keep();
  let version: number | null;
  try {
    version = (await runSeriesCommand(envelope(seriesId, null, k.sent.command, k.sent.key))).new_version ?? null;
  } catch (e) {
    // Refused on the first try: nothing is on the server, so the form is free to change.
    if (!again && isServerRefusal(e)) { k.sent = null; keep(); }
    throw e;
  }
  k.made = true;
  keep();
  // Each step goes against the version the one before left: anything saved on the draft since then refuses it.
  if (version === null) throw new Error('create: no version came back');
  version = (await runSeriesCommand(envelope(seriesId, version, setProgramCommand(blankDays(londonDaysBetweenKeys(form.first, form.last) + 1)), newIdempotencyKey()))).new_version ?? null;
  if (k.flyer) {
    if (version === null) throw new Error('days: no version came back');
    const url = await upload(seriesId, k.flyer);
    await runSeriesCommand(envelope(seriesId, version, upsertCommand({ name: form.name.trim(), default_cover_image_url: url }), newIdempotencyKey()));
  }
}
