// The "When is it?" sheet's server side: every coming date, the preview of a change of rule, and one save.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { readOlderPage, withOlder } from '@/modules/organiser/p3/data/olderDates';
import { useGatedCopy } from '@/modules/organiser/p3/onboarding/gate';
import { repeatFailure } from '@/modules/organiser/p3/model/repeat';
import { goLiveCheckQueryKey } from '@/modules/organiser/shared/goLiveCheck';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import { eventWorkspaceQueryKey, fetchEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { ORGANISER_HOME_KEY, runBatchItems, runOccurrenceCommand, seriesWorkspaceQueryKey, type BatchItem } from '@/modules/organiser/shared/selfServeApi';
import { isNetworkFailure, isOnboardingRefusal, isVersionConflict } from '@/modules/organiser/shared/selfServeErrors';
import { cancelCommand, envelope, newIdempotencyKey, uncancelCommand } from '@/modules/organiser/shared/seriesCommands';
import { factsOf, planOf, switchSteps, type Shown, type Step, type WhenChoices, type WhenFacts } from './whenModel';

const PREVIEW_WAIT_MS = 350;
const MAX_PAGES = 20;

/** The read holds the newest 100 dates: is a coming one still missing? (contract section 7) */
const comingMissing = (ws: EventWorkspace, today: string) => ws.hasMore && !!ws.nextBefore && ws.nextBefore > today;

/** The event with EVERY coming date, however many pages that takes. */
async function withAllComing(ws: EventWorkspace, today: string): Promise<EventWorkspace> {
  let out = ws;
  for (let i = 0; comingMissing(out, today); i += 1) {
    if (i >= MAX_PAGES) throw new Error('dates_not_loaded');
    const page = await readOlderPage(ws.series.id, out.nextBefore as string);
    out = { ...withOlder(out, { dates: page.dates, complete: !page.hasMore }), hasMore: page.hasMore, nextBefore: page.nextBefore };
  }
  return out;
}

/** `ws` is null until every coming date is here. While a newer version loads, the last full one stays, so choices on screen are not lost. */
export function useAllComing(ws: EventWorkspace, today: string): { ws: EventWorkspace | null; failed: boolean; retry: () => void } {
  const more = comingMissing(ws, today);
  const q = useQuery({
    queryKey: [...eventWorkspaceQueryKey(ws.series.id), 'all-coming', ws.series.version, ws.dates.length],
    queryFn: () => withAllComing(ws, today),
    enabled: more,
    placeholderData: (before: EventWorkspace | undefined) => before,
  });
  return { ws: more ? q.data ?? null : ws, failed: more && (q.isError || q.fetchStatus === 'paused'), retry: () => void q.refetch() };
}

/** Why a save or a preview did not work, as the sheet words it. */
export type WhenFail =
  | { kind: 'offline' | 'conflict' | 'signedOut'; /** An earlier batch of this save already landed. */ part?: true }
  | { kind: 'failed'; /** The app's own sentence for this refusal; null when it has none. */ why: string | null; part?: true };

const GENERIC_LINE = /^Something went wrong|^We could not save/;

export function signedOutError(e: unknown): boolean {
  const { message, code } = (e ?? {}) as { message?: unknown; code?: unknown };
  return code === 'PGRST301' || code === '42501' || /authentication_required|jwt expired|permission denied for function/i.test(String(message ?? ''));
}

/** `has_bookings` / `has_raffle_entries`: the night must be cancelled with a reason instead of skipped. */
const needsReason = (e: unknown) => /^(has_bookings|has_raffle_entries)\b/.test(String((e as { message?: unknown } | null)?.message ?? '').trim());
const datesChanged = (e: unknown) => /^dates_changed\b/.test(String((e as { message?: unknown } | null)?.message ?? '').trim());

function failOf(e: unknown, copy: (e: unknown) => string): WhenFail {
  if (isNetworkFailure(e)) return { kind: 'offline' };
  if (signedOutError(e)) return { kind: 'signedOut' };
  if (isVersionConflict(e) || datesChanged(e)) return { kind: 'conflict' };
  const why = copy(e);
  return { kind: 'failed', why: !why || GENERIC_LINE.test(why) ? null : why };
}

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 10)) : []);

export type SaveResult = { ok: true } | { ok: false; ask: string[] } | { ok: false; ask?: undefined; fail: WhenFail };

export function useWhenDates(ws: EventWorkspace, choices: WhenChoices, today: string) {
  const uid = useAuth().user?.id;
  const qc = useQueryClient();
  const gated = useGatedCopy();
  const facts = useMemo(() => factsOf(ws, today), [ws, today]);
  const seriesId = facts.seriesId;

  // One idempotency key per exact send, kept until the save is in: a repeat press, or a retry after a lost answer, is the same write.
  const keys = useRef(new Map<string, string>());
  const items = (f: WhenFacts, steps: Step[]): BatchItem[] => {
    let first = true;
    return steps.map((s) => {
      const id = s.target === 'series' ? f.seriesId : s.id;
      const sig = JSON.stringify([id, f.version, s.command]);
      if (!keys.current.has(sig)) keys.current.set(sig, newIdempotencyKey());
      // Only the first event command carries the version; the server hands the next one the version it left.
      const version = s.target === 'occurrence' ? s.version : first ? f.version : null;
      if (s.target === 'series') first = false;
      return { envelope: envelope(id, version, s.command, keys.current.get(sig)) };
    });
  };

  const reload = async () => {
    invalidatePublicEventCaches(qc);
    for (const queryKey of [seriesWorkspaceQueryKey(seriesId, uid), ORGANISER_HOME_KEY, goLiveCheckQueryKey(seriesId)]) void qc.invalidateQueries({ queryKey });
    await qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) });
  };

  // ---- the preview: what a change of rule would take off ----
  const steps = useMemo(() => switchSteps(facts, choices, today), [facts, choices, today]);
  const [nonce, setNonce] = useState(0);
  const key = steps.length ? JSON.stringify([facts.version, steps, nonce]) : '';
  const [answer, setAnswer] = useState<{ key: string; shown?: Shown; fail?: WhenFail; held?: unknown } | null>(null);
  useEffect(() => {
    if (!key) return undefined;
    let mine = true;
    const t = window.setTimeout(() => {
      const send = items(facts, steps);
      send[0] = { ...send[0], preview: true };
      runBatchItems(send).then(
        (res) => {
          if (!mine) return;
          const data = res[steps.findIndex((s) => s.target === 'series' && s.rule)]?.data;
          setAnswer({ key, shown: { remove: list(data?.will_remove), cancel: list(data?.will_cancel_booked) } });
        },
        (e) => {
          if (!mine) return;
          setAnswer(isOnboardingRefusal(e) ? { key, held: e } : { key, fail: failOf(e, repeatFailure) });
          if (isVersionConflict(e)) void reload();
        },
      );
    }, PREVIEW_WAIT_MS);
    return () => { mine = false; window.clearTimeout(t); };
    // the steps and the event are read through key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const now = key && answer?.key === key ? answer : null;
  const preview = { checking: !!key && !now, shown: now?.shown ?? null, fail: now?.fail ?? null, held: now?.held ?? null };

  // ---- the save ----
  const [refused, setRefused] = useState<string[]>([]);
  const running = useRef(false);
  const landed = useRef(false);
  const save = async (reason: string | null): Promise<SaveResult | null> => {
    if (running.current) return null;
    running.current = true;
    let f = facts;
    let no = refused;
    let steps: Step[] = [];
    try {
      // At most: the change of rule, then the nights to skip on the new dates.
      for (let i = 0; i < 3; i += 1) {
        const plan = planOf(f, choices, today, { shown: preview.shown, refused: no, reason });
        if (!plan) break;
        if (plan.asks.length && !reason) return { ok: false, ask: plan.asks };
        steps = plan.steps;
        const send = items(f, steps);
        const at = steps.findIndex((s) => s.target === 'series' && s.rule);
        if (at >= 0) {
          if (!preview.shown) return { ok: false, fail: { kind: 'conflict' } };
          send[at] = { ...send[at], shown: { ...preview.shown, ...(preview.shown.cancel.length && reason ? { reason } : {}) } };
        }
        await runBatchItems(send);
        landed.current = true;
        if (!plan.again) break;
        f = factsOf(await withAllComing(await fetchEventWorkspace(seriesId), today), today);
      }
      keys.current.clear();
      await reload();
      landed.current = false;
      return { ok: true };
    } catch (e) {
      const index = (e as { batchIndex?: unknown } | null)?.batchIndex;
      const step = needsReason(e) && typeof index === 'number' ? steps[index] : undefined;
      const id = (step?.command.payload as { occurrence_id?: unknown } | undefined)?.occurrence_id;
      const date = f.coming.find((x) => x.id === id)?.date;
      // The nights before this one may be part of a rule that is already in: show what the server holds now.
      if (!isNetworkFailure(e)) await reload();
      if (date) {
        no = [...no, date];
        setRefused(no);
        return { ok: false, ask: planOf(f, choices, today, { shown: preview.shown, refused: no })?.asks ?? [date] };
      }
      if (datesChanged(e)) setNonce((n) => n + 1);
      const why = failOf(e, (x) => gated(x, repeatFailure));
      return { ok: false, fail: landed.current ? { ...why, part: true } : why };
    } finally {
      running.current = false;
    }
  };

  /** One night, at once: cancel it with a reason, or put it back on. */
  const oneNight = async (dates: readonly string[], reason: string | null): Promise<{ ok: boolean; error: string | null; fail?: WhenFail }> => {
    try {
      for (const d of dates) {
        const row = facts.coming.find((x) => x.date === d);
        if (!row) continue;
        const command = reason === null ? uncancelCommand() : cancelCommand(reason);
        const sig = JSON.stringify([row.id, row.version, command]);
        if (!keys.current.has(sig)) keys.current.set(sig, newIdempotencyKey());
        await runOccurrenceCommand(envelope(row.id, row.version, command, keys.current.get(sig)));
      }
      await reload();
      return { ok: true, error: null };
    } catch (e) {
      if (!isNetworkFailure(e)) await reload();
      const why = failOf(e, (x) => gated(x, repeatFailure));
      return { ok: false, fail: why, error: why.kind === 'offline' ? 'No signal. Not saved. Your choices are still here.' : why.kind === 'failed' ? why.why : null };
    }
  };

  return { facts, preview, refused, save, oneNight, recheck: () => setNonce((n) => n + 1), openHeld: () => { if (preview.held) gated(preview.held, repeatFailure); } };
}
