import { isNetworkFailure, isServerRefusal } from '../../shared/selfServeErrors';
import type { OwnerCommand, OverridePatch } from '../../shared/seriesCommands';
import { overrideCommand } from '../../shared/seriesCommands';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { V2 } from './copy';

/**
 * Editor v2 (S1), pure: the draft, the change list the save bar names, the write plan and its order,
 * the partial-failure runner, and the rule checks (findings 14, 15). No React, no network.
 */

/** The formats v2 draws. Every other format keeps today's screens. */
const V2_FORMATS = ['recurring', 'one_off'] as const;
export const isV2Format = (format: string | null | undefined): boolean =>
  !!format && (V2_FORMATS as readonly string[]).includes(format);

/** The events that open in the one event screen: weekly, one-off, course and festival, never a festival's own series. */
export const hasEditor = (series: { format?: string | null; festival_id?: string | null }): boolean =>
  (isV2Format(series.format) || series.format === 'course' || series.format === 'festival') && !series.festival_id;

/** Event-wide fields v2 holds in its draft (Name, About, Venue). */
export interface EventFields { name: string; about: string; venueId: string | null }
const EVENT_LABELS: Record<keyof EventFields, string> = { name: V2.name, about: V2.about, venueId: V2.venue };

/** One night's own changes. A key present with null = Back to usual. */
export type NightPatch = Pick<OverridePatch, 'title' | 'description' | 'venue_id' | 'city_id' | 'cover_image_url'>;
const NIGHT_LABELS: Record<keyof NightPatch, string> = {
  title: V2.nightName, description: V2.nightAbout, venue_id: V2.venue, city_id: V2.venue, cover_image_url: V2.nightPicture,
};
export const NIGHT_ABOUT_MAX = 2000;

/** One night's sessions as edited (the full programme the writer takes back), read at `version`. */
interface NightSessions { version: number; payload: Record<string, unknown>[]; rows: readonly unknown[] }

export interface EditorDraft {
  event: Partial<EventFields>;
  /** occurrence id -> that night's patch */
  nights: Record<string, NightPatch>;
  /** occurrence id -> that night's changed sessions (absent = untouched) */
  sessions?: Record<string, NightSessions>;
}
export const EMPTY_DRAFT: EditorDraft = { event: {}, nights: {}, sessions: {} };

/** True when the draft holds nothing to save. */
export const draftEmpty = (d: EditorDraft): boolean =>
  !Object.keys(d.event).length && !Object.values(d.nights).some((p) => nightKeys(p).length) && !Object.keys(d.sessions ?? {}).length;
export { sameV2Editor } from './scope';

/** Finding 4: only nights still on the event. Save skips the others, so the save bar must not count them. */
export function knownDraft(d: EditorDraft, dates: readonly Pick<WorkspaceDate, 'id'>[]): EditorDraft {
  const on = (m: Record<string, unknown> | undefined) => Object.keys(m ?? {}).every((k) => dates.some((x) => x.id === k));
  if (on(d.nights) && on(d.sessions)) return d;
  const keep = <T,>(m: Record<string, T> | undefined) => Object.fromEntries(Object.entries(m ?? {}).filter(([k]) => dates.some((x) => x.id === k)));
  return { ...d, nights: keep(d.nights), sessions: keep(d.sessions) };
}

/** Only the event fields that differ from the saved ones (typing back to the saved value is no change). */
export function eventChanges(base: EventFields, draft: Partial<EventFields>): (keyof EventFields)[] {
  return (Object.keys(EVENT_LABELS) as (keyof EventFields)[]).filter((k) => k in draft && norm(draft[k]) !== norm(base[k]));
}
const norm = (v: unknown) => (typeof v === 'string' ? v.trim() : v ?? null);

/** Every change the save bar holds, as labels: event-wide first, then nights by date. */
/** `orderOf` sorts nights (an ISO date; defaults to `dayOf`, whose words do not sort by date). */
export function changeList(base: EventFields, draft: EditorDraft, dayOf: (occId: string) => string, orderOf: (occId: string) => string = dayOf): string[] {
  const out = eventChanges(base, draft.event).map((k) => EVENT_LABELS[k]);
  for (const occ of sortedNights(draft.nights, orderOf)) {
    const keys = nightKeys(draft.nights[occ]);
    for (const k of keys) out.push(`${NIGHT_LABELS[k]} (${dayOf(occ)})`);
  }
  for (const occ of sortedNights(draft.sessions, orderOf)) out.push(`${V2.nightSessions} (${dayOf(occ)})`);
  return dedupe(out);
}
const dedupe = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) === i);
const sortedNights = (m: Record<string, unknown> | undefined, orderOf: (occId: string) => string) =>
  Object.keys(m ?? {}).sort((a, b) => orderOf(a).localeCompare(orderOf(b)));
const nightKeys = (p: NightPatch | undefined) =>
  (p ? (Object.keys(p) as (keyof NightPatch)[]).filter((k) => k !== 'city_id') : []);

/** "Name", "Name and About", "Name and 7 more" (finding 12: max 2 lines in a toast). */
export function summaryOf(list: readonly string[]): string {
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list[0]} and ${list.length - 1} more`;
}

type StepTarget = 'series' | 'occurrence' | 'programme';
export interface WriteStep {
  /** What the save bar names when this step fails. */
  part: string;
  target: StepTarget;
  /** series id or occurrence id */
  id: string;
  /** the occurrence's version as read; the runner chains it when an earlier step bumped it */
  version: number | null;
  /** series / occurrence steps; null for a programme step */
  command: OwnerCommand | null;
  /** programme steps: the full sessions list for organiser_set_occurrence_programme_v1 */
  payload?: Record<string, unknown>[];
  /** 0 event-wide, 1 night overrides, 2 sessions */
  order: 0 | 1 | 2;
  /** One tap, two commands: this step and its `together` neighbour are one all-or-nothing call (event_command_batch_p5). */
  together?: true;
}

/**
 * The write plan. Event-wide commands (built by the existing detailsPlan) first, then each night's
 * set_override, then sessions. A night patch with no keys sends nothing; an untouched draft is [].
 */
export function writePlan(seriesId: string, eventCommands: readonly OwnerCommand[], draft: EditorDraft,
  dates: readonly Pick<WorkspaceDate, 'id' | 'version'>[], dayOf: (occId: string) => string, orderOf: (occId: string) => string = dayOf): WriteStep[] {
  const steps: WriteStep[] = eventCommands.map((command) => ({ part: eventPartOf(command), target: 'series', id: seriesId, version: null, command, order: 0 }));
  for (const occ of sortedNights(draft.nights, orderOf)) {
    const patch = draft.nights[occ];
    if (!nightKeys(patch).length) continue;
    const d = dates.find((x) => x.id === occ);
    if (!d) continue;
    steps.push({ part: dayOf(occ), target: 'occurrence', id: occ, version: d.version, command: overrideCommand(patch), order: 1 });
  }
  for (const occ of sortedNights(draft.sessions, orderOf)) {
    if (!dates.some((x) => x.id === occ)) continue;
    const s = (draft.sessions ?? {})[occ];
    steps.push({ part: `${V2.nightSessions} (${dayOf(occ)})`, target: 'programme', id: occ, version: s.version, command: null, payload: s.payload, order: 2 });
  }
  return steps.sort((a, b) => a.order - b.order);
}
function eventPartOf(c: OwnerCommand | null): string {
  if (!c) return V2.eventCard;
  const p = c.payload ?? {};
  const parts: string[] = [];
  if ('name' in p || 'series_name' in p) parts.push(V2.name);
  if ('default_description' in p) parts.push(V2.about);
  if ('default_venue_id' in p || 'venue_id' in p) parts.push(V2.venue);
  return parts.length ? parts.join(', ') : V2.eventCard;
}

export interface RunResult { done: number; failed: string[]; error: unknown | null }
export type StepSend = (step: WriteStep, seriesVersion: number | null, occurrenceVersion: number | null) =>
  Promise<{ new_version?: number; version?: number } | null | undefined>;

/** Sends several steps in ONE all-or-nothing call, answers in the same order. A refusal throws; `batchIndex` on it is the refused step. */
type GroupSend = (steps: readonly WriteStep[], occurrenceVersions: readonly (number | null)[], seriesVersion: number | null) => Promise<readonly Awaited<ReturnType<StepSend>>[]>;

/** The server's per-call limits: programmes, date commands (of which the editor batches the cancel / bring back), and one save's own steps (an event with its dates). */
const GROUP_MAX = { programme: 60, cancel: 60, together: 100 } as const;
const groupKind = (s: WriteStep): keyof typeof GROUP_MAX | null =>
  (s.together ? 'together' : s.target === 'programme' ? 'programme' : s.target === 'occurrence' && s.command?.kind === 'occurrence.cancel' ? 'cancel' : null);

/** The steps from `from` that can travel in one call: the same kind, each a different night (a `together` pair may share its event), up to the limit. */
export function groupFrom(steps: readonly WriteStep[], from: number): WriteStep[] {
  const kind = groupKind(steps[from]);
  if (!kind) return [steps[from]];
  const out: WriteStep[] = [];
  const seen = new Set<string>();
  for (let i = from; i < steps.length && out.length < GROUP_MAX[kind]; i += 1) {
    if (groupKind(steps[i]) !== kind || (kind !== 'together' && seen.has(steps[i].id))) break;
    seen.add(steps[i].id);
    out.push(steps[i]);
  }
  return out;
}

/** The parts not saved, the refused one first. */
function failedParts(left: readonly WriteStep[], error: unknown): string[] {
  const at = (error as { batchIndex?: unknown } | null)?.batchIndex;
  const refused = typeof at === 'number' ? left[at] : undefined;
  return dedupe([...(refused ? [refused.part] : []), ...left.map((s) => s.part)]);
}

/** Versions only go up, so the higher one is the current one (a held version, or the refetched one). */
const newerOf = (a: number | null | undefined, b: number | null | undefined): number | null =>
  (a == null ? b ?? null : b == null ? a : Math.max(a, b));

/**
 * Runs the plan in order from `from` (a retry starts after the steps that landed). Stops at the first
 * failure: the bar stays and names that part and every part after it ("Not saved: <part>").
 * With `sendGroup`, the same change on many nights is one all-or-nothing call: a refused night leaves its whole group unsaved.
 */
export async function runPlan(steps: readonly WriteStep[], from: number, seriesVersion: number | null, send: StepSend,
  occStart: Readonly<Record<string, number>> = {}, sendGroup?: GroupSend): Promise<RunResult & { seriesVersion: number | null; occ: Record<string, number> }> {
  let v = seriesVersion;
  // a night's override and its sessions share the occurrence version: the second step sends what the first left
  // (a retry passes back `occ` from the run that stopped, so the sessions step still sends the bumped version)
  const occ: Record<string, number> = { ...occStart };
  // someone else may have changed the night since: the newer of the two
  const versionOf = (s: WriteStep) => (s.target === 'series' ? null : newerOf(occ[s.id], s.version));
  for (let i = from; i < steps.length;) {
    const group = sendGroup ? groupFrom(steps, i) : [steps[i]];
    try {
      const answers = sendGroup && group.length > 1 ? await sendGroup(group, group.map(versionOf), v) : [await send(group[0], v, versionOf(group[0]))];
      group.forEach((s, n) => {
        const res = answers[n];
        if (s.target === 'series' && typeof res?.new_version === 'number') v = res.new_version;
        const nv = res?.new_version ?? res?.version;
        if (s.target !== 'series' && typeof nv === 'number') occ[s.id] = nv;
      });
    } catch (error) {
      return { done: i, failed: failedParts(steps.slice(i), error), error, seriesVersion: v, occ };
    }
    i += group.length;
  }
  return { done: steps.length, failed: [], error: null, seriesVersion: v, occ };
}

/**
 * What a run that stopped part-way keeps for the retry: the idempotency keys of the steps that did not land (an
 * answer may be lost), the cancel / programme steps that landed (never sent again), and the series and occurrence versions the landed
 * steps left. A step is known by its content, not its place in the plan. A write that lands on a target ends the older keys
 * and landed steps of that target: the server no longer holds them, so the same content later is a new write.
 */
export interface SaveHold { keys: Record<string, string>; landed: string[]; occ: Record<string, number>; seriesVersion: number | null;
  /** The series step (alone or in a pair) whose answer never came, and the version it went against: sent again exactly as it was. */
  lost?: { sig: string; version: number | null } }
export const stepSig = (s: WriteStep): string => JSON.stringify([s.target, s.id, s.command, s.payload ?? null]);
export type HeldSend = (step: WriteStep, seriesVersion: number | null, occurrenceVersion: number | null, key: string) =>
  ReturnType<StepSend>;
export type HeldGroupSend = (steps: readonly WriteStep[], occurrenceVersions: readonly (number | null)[], keys: readonly string[], seriesVersion: number | null) => ReturnType<GroupSend>;

/** Runs the plan minus the steps that landed; returns the hold to keep (null once every step landed) and the series version it left. */
export async function runHeld(steps: readonly WriteStep[], hold: SaveHold | null, seriesVersion: number | null, send: HeldSend,
  newKey: () => string, sendGroup?: HeldGroupSend): Promise<{ hold: SaveHold | null; failed: string[]; error: unknown | null; landed: number; seriesVersion: number | null }> {
  const h: SaveHold = hold ?? { keys: {}, landed: [], occ: {}, seriesVersion: null };
  const sigs = new Map(steps.map((s) => [s, stepSig(s)] as const));
  const todo = steps.filter((s) => !h.landed.includes(sigs.get(s)!));
  const keys = { ...h.keys };
  for (const s of todo) keys[sigs.get(s)!] ??= newKey();
  const nextSeries = todo.find((s) => s.target === 'series');
  const from = h.lost && nextSeries && sigs.get(nextSeries) === h.lost.sig ? h.lost.version : newerOf(h.seriesVersion, seriesVersion);
  const r = await runPlan(todo, 0, from, (s, v, o) => send(s, v, o, keys[sigs.get(s)!]), h.occ,
    sendGroup && ((group, versions, v) => sendGroup(group, versions, group.map((s) => keys[sigs.get(s)!]), v)));
  if (!r.error) return { hold: null, failed: [], error: null, landed: steps.length, seriesVersion: r.seriesVersion };
  const now = todo.slice(0, r.done);
  const left = todo.slice(r.done);
  const lastCall = left.slice(0, sendGroup ? groupFrom(left, 0).length : 1);
  const offline = isNetworkFailure(r.error);
  // a call the server did not refuse (its answer was lost) may have been written too
  const written = new Set([...now, ...(isServerRefusal(r.error) ? [] : lastCall)].map((s) => s.id));
  const stands = (sig: string) => !written.has((JSON.parse(sig) as string[])[1]);
  const landed = [...h.landed.filter(stands), ...now.filter((s) => ['cancel', 'programme'].includes(groupKind(s) ?? '')).map((s) => sigs.get(s)!)];
  const kept = Object.fromEntries([...Object.entries(h.keys).filter(([sig]) => stands(sig)), ...left.map((s) => [sigs.get(s)!, keys[sigs.get(s)!]])]);
  // Held only when a series step landed (now or before): a refused run must not pin the version it was refused for.
  const heldVersion = now.some((s) => s.target === 'series') ? r.seriesVersion : h.seriesVersion;
  const event = lastCall.find((s) => s.target === 'series');
  const lost = event && offline ? { sig: sigs.get(event)!, version: r.seriesVersion } : undefined;
  // `landed` counts the steps of THIS plan that are in, so a caller can say "3 of 5".
  return { hold: { keys: kept, landed, occ: r.occ, seriesVersion: heldVersion, ...(lost && { lost }) }, failed: r.failed, error: r.error,
    landed: steps.length - todo.length + r.done, seriesVersion: r.seriesVersion };
}

/** What the person ticked on / off in a list sheet, kept apart from the list so it applies to the latest saved one. */
export type ListEdits = Readonly<Record<string, boolean>>;
export const applyEdits = (latest: readonly string[], edits: ListEdits): string[] =>
  [...latest.filter((x) => edits[x] !== false), ...Object.keys(edits).filter((x) => edits[x] && !latest.includes(x))];
/** One tap. Back to what is saved = no edit. */
export function editList(latest: readonly string[], edits: ListEdits, item: string, on: boolean): ListEdits {
  const { [item]: _old, ...rest } = edits;
  return on === latest.includes(item) ? rest : { ...rest, [item]: on };
}

/** Finding 15a: an end at or before the start saves as ends next day. Times 'HH:MM'. */
export function sessionEnds(start: string, end: string | null): { end: string | null; nextDay: boolean } {
  if (!end) return { end: null, nextDay: false };
  return { end, nextDay: end <= start };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Finding 15b: a repeat's last date is today or later and falls on the repeat weekday (0 = Sunday). */
export function lastDateProblem(last: string | null, today: string, weekday: number): string | null {
  if (!last) return null;
  if (last < today) return V2.lastDatePast;
  const day = new Date(`${last}T12:00:00Z`).getUTCDay();
  return day === weekday ? null : V2.lastDateWeekday(WEEKDAYS[weekday]);
}

/** Finding 14a: Who runs it keeps at least one organiser; removing yourself asks first. */
export function removeOrganiser(ids: readonly string[], remove: string, me: string | null): 'last' | 'self' | 'ok' {
  if (ids.length <= 1 && ids.includes(remove)) return 'last';
  return remove === me ? 'self' : 'ok';
}

/** Finding 14b: removing a session that some dates changed warns how many lose their change. */
export const removeSessionWarning = (datesWithChanges: number): string | null =>
  (datesWithChanges > 0 ? V2.sessionOverrides(datesWithChanges) : null);

/** The per-night sessions writer refuses multi-day, cancelled and past dates: disable with a reason, never send. */
export function nightSessionsOff(d: Pick<WorkspaceDate, 'occurrence_date' | 'lifecycle_status'>, today: string, multiDay: boolean): string | null {
  if (multiDay) return V2.nightSessionsOff.multiDay;
  if (d.lifecycle_status === 'cancelled') return V2.nightSessionsOff.cancelled;
  if (d.occurrence_date < today) return V2.nightSessionsOff.past;
  return null;
}

/** The roles a night may set (the writer takes only these; `dancing` live in prod since admin 2026-11). */
export const NIGHT_ROLES = ['teaching', 'djing', 'dancing'] as const;

export type DateTag = 'cancelled' | 'ended' | 'changed' | null;
export function dateTagOf(d: Pick<WorkspaceDate, 'lifecycle_status' | 'has_override' | 'override_keys' | 'session_overrides_count' | 'added_sessions_count'>, seriesStatus: string): DateTag {
  if (d.lifecycle_status === 'cancelled') return 'cancelled';
  if (d.lifecycle_status === 'ended' || seriesStatus === 'ended') return 'ended';
  if (d.has_override || d.override_keys.length > 0 || d.session_overrides_count > 0 || d.added_sessions_count > 0) return 'changed';
  return null;
}
export const DATE_TAG_WORD: Record<Exclude<DateTag, null>, string> = { cancelled: V2.tagCancelled, ended: V2.tagEnded, changed: V2.tagChanged };

export function upcomingOf<T extends Pick<WorkspaceDate, 'occurrence_date'>>(dates: readonly T[], today: string): T[] {
  return dates.filter((d) => d.occurrence_date >= today).sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
}

/** Night row state: "Usual" or "Changed for this night", the draft beating what is saved. */
export function nightFieldState(key: keyof NightPatch, savedKeys: readonly string[], patch: NightPatch | undefined): 'usual' | 'changed' {
  if (patch && key in patch) return patch[key] == null ? 'usual' : 'changed';
  return savedKeys.includes(key) ? 'changed' : 'usual';
}

/**
 * What a write read BEFORE it ran, per step kind: the old value of every key the step sends (series.upsert,
 * occurrence.set_override: a night key that was inherited reads null), the old rule / lifecycle / organiser
 * payload, the old time ({new_local_start, new_local_end} or {reset:true}), the old cancel state
 * ({cancelled, reason}), the old programme tree ({days}) or, for a programme step, {payload} (the old sessions list).
 */
export type StepBefore = Record<string, unknown>;

const hasKeys = (before: StepBefore, keys: string[]) => keys.every((k) => k in before);
const sameStep = (step: WriteStep, command: OwnerCommand | null, payload?: Record<string, unknown>[]): WriteStep =>
  ({ ...step, command, payload });

/**
 * The step that puts the value read before a write back (the toast's Undo). null = no safe inverse (a key the
 * read did not cover, an unknown kind), and the toast then shows without Undo. Pure.
 *  - series.upsert / occurrence.set_override: same kind, each sent key set to its old value
 *  - series.set_recurrence / series.set_organisers / series.set_program: same kind with the old payload
 *  - series.set_lifecycle: same kind, to the old state
 *  - occurrence.set_time: set_time with the old times, or reset when the night had none of its own
 *  - occurrence.cancel: cancel flipped back (cancel -> bring back; bring back -> cancel with the old reason)
 *  - series.end_run: before.resume -> series.resume_run {} (a weekly event); else set_lifecycle back to before.to (a one-off)
 *  - occurrence.move_date: move_date back to the old date (the old day is free again after the move)
 *  - programme: the old sessions list replaced back
 */
export function inverseOf(step: WriteStep, before: StepBefore | null | undefined): WriteStep | null {
  if (!before) return null;
  if (step.target === 'programme') {
    return Array.isArray(before.payload) ? sameStep(step, null, before.payload as Record<string, unknown>[]) : null;
  }
  const c = step.command;
  if (!c) return null;
  const keys = Object.keys(c.payload ?? {});
  switch (c.kind) {
    case 'series.upsert':
    case 'occurrence.set_override': {
      if (!keys.length || !hasKeys(before, keys)) return null;
      return sameStep(step, { kind: c.kind, payload: Object.fromEntries(keys.map((k) => [k, before[k]])) });
    }
    case 'series.set_recurrence':
      return hasKeys(before, ['mode']) ? sameStep(step, { kind: c.kind, payload: { ...before } }) : null;
    case 'series.set_organisers':
      return Array.isArray(before.organiser_ids) ? sameStep(step, { kind: c.kind, payload: { organiser_ids: before.organiser_ids } }) : null;
    case 'series.set_program':
      return Array.isArray(before.days) ? sameStep(step, { kind: c.kind, payload: { days: before.days } }) : null;
    case 'series.set_lifecycle':
      return typeof before.to === 'string' ? sameStep(step, { kind: c.kind, payload: { to: before.to } }) : null;
    case 'occurrence.set_time':
      if (before.reset === true) return sameStep(step, { kind: c.kind, payload: { reset: true } });
      return typeof before.new_local_start === 'string'
        ? sameStep(step, { kind: c.kind, payload: { new_local_start: before.new_local_start, new_local_end: before.new_local_end ?? null } })
        : null;
    case 'occurrence.cancel': {
      if (typeof before.cancelled !== 'boolean') return null;
      if (before.cancelled) {
        const reason = typeof before.reason === 'string' ? before.reason : '';
        return sameStep(step, { kind: c.kind, payload: { cancelled: true, reason, ...(before.extra === false ? { extra: false } : {}) } });
      }
      return sameStep(step, { kind: c.kind, payload: { cancelled: false } });
    }
    case 'series.end_run':
      if (before.resume === true) return sameStep(step, { kind: 'series.resume_run', payload: {} });
      return typeof before.to === 'string' ? sameStep(step, { kind: 'series.set_lifecycle', payload: { to: before.to } }) : null;
    case 'occurrence.move_date':
      return typeof before.to_date === 'string' ? sameStep(step, { kind: c.kind, payload: { to_date: before.to_date } }) : null;
    default:
      return null;
  }
}

/** An onboarding refusal with the page it is about put back (a pair call's DETAIL holds only `batch_item:<n>`). */
export const refusalForPage = (e: unknown, page: string) =>
  ({ message: String((e as { message?: unknown }).message), details: JSON.stringify({ organiser_id: page }) });

/** The series.set_organisers payload / before-snapshot (admin RPC contract key). Callers outside the allow-listed files build it here. */
export const organisersPayload = (ids: string[]): { organiser_ids: string[] } => ({ organiser_ids: ids });
