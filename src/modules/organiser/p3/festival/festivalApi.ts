// The admin festival screens' writes. Every one goes through the existing command doors, against the version last read.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { EventWorkspace } from '../../events/eventModel';
import { goLiveCheckQueryKey } from '../../shared/goLiveCheck';
import { invalidatePublicEventCaches } from '../../shared/publicCache';
import { eventWorkspaceQueryKey } from '../../shared/runCommands';
import { supabase } from '@/integrations/supabase/client';
import { ORGANISER_HOME_KEY, createSeriesCommand, runBulkCommand, runSeriesCommand } from '../../shared/selfServeApi';
import { commandErrorMessage, isNetworkFailure, isVersionConflict } from '../../shared/selfServeErrors';
import {
  SERIES_TIMEZONE, bulkShiftCommand, envelope, newIdempotencyKey, newSeriesId, setProgramCommand, upsertCommand, type BulkCommand, type OwnerCommand,
} from '../../shared/seriesCommands';
import { londonDaysBetweenKeys } from '@/lib/londonDate';
import { blankDays, firstDayOf, type NewState } from './festivalModel';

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
      if (!isNetworkFailure(error)) lost.current = null;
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

/**
 * Move the first day: the server moves the date row, the programme and the pass days. A draft takes its new first day; any
 * other festival has a date row that series.upsert does not move, so that row is moved and the first day follows it.
 */
export function moveCommand(ws: EventWorkspace, to: string): AnyCommand | null {
  const first = firstDayOf(ws);
  if (!first || first === to) return null;
  const row = ws.dates.find((d) => d.lifecycle_status === 'scheduled');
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
/** The typed form, the id the festival will have, the flyer as a data address, and one key per step and exact command. */
export interface Kept { form: NewState; seriesId: string; flyer: string | null; flyerUrl: string | null; keys: Record<string, { sig: string; key: string }> }
const BLANK: NewState = { name: '', who: '', first: '', last: '', place: '', link: '', flyer: false };
export const blankKept = (): Kept => ({ form: BLANK, seriesId: newSeriesId(), flyer: null, flyerUrl: null, keys: {} });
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
export function clearKept(): void { try { window.sessionStorage.removeItem(STORE); } catch { /* storage off */ } }

/**
 * Makes the draft in steps, all on ONE id chosen up front: the festival, its empty days, its flyer. Running it again (a retry,
 * a second tap after a reload) repeats the same steps on the same id, so there is never a second festival.
 */
export async function createFestival(k: Kept, cityId: string | null, upload: (seriesId: string, flyer: string) => Promise<string>): Promise<void> {
  const { form, seriesId } = k;
  const step = async (name: string, command: OwnerCommand, version: number | null, also = '') => {
    const sig = JSON.stringify(command) + also;
    if (k.keys[name]?.sig !== sig) k.keys[name] = { sig, key: newIdempotencyKey() };
    writeKept(k);
    return (await runSeriesCommand(envelope(seriesId, version, command, k.keys[name].key))).new_version ?? null;
  };
  const days = londonDaysBetweenKeys(form.first, form.last) + 1;
  const v = await step('create', createSeriesCommand({
    name: form.name.trim(), format: 'festival', timezone: SERIES_TIMEZONE, default_start_date: form.first,
    default_ticket_url: form.link.trim(), default_venue_id: form.placeId ?? null, default_city_id: cityId,
  }, form.who), null, form.last); // another last day asks for a fresh version, not the first answer again
  await step('days', setProgramCommand(blankDays(days)), v);
  if (k.flyer) {
    k.flyerUrl ??= await upload(seriesId, k.flyer);
    await step('flyer', upsertCommand({ name: form.name.trim(), default_cover_image_url: k.flyerUrl }), null);
  }
}
