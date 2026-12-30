import { batchLoader, readBatchSave } from '@/lib/batchRpc';
import { supabase } from '@/integrations/supabase/client';
import { flags } from '@/lib/featureFlags';
import { NOT_DEACTIVATED } from '@/lib/notDeactivatedFilter';
import type { ClaimCandidate, ClaimHint, ClaimableOrganiser } from './claimHint';
import type { HomeSeriesFull } from './homeModel';
import type { Json } from '@/integrations/supabase/types';
import { parseDateDetail, parseWorkspace, type DateDetail, type SeriesWorkspace } from './seriesModel';
import { upsertCommand, type BulkCommand, type CommandEnvelope, type OwnerCommand } from './seriesCommands';
import { parseProgramme, parseSaveResult, type PeopleRole, type Programme, type SaveResult, type WireSession } from './programmeModel';
import {
  parseIncomingRequests,
  parseRemoval,
  parseTeam,
  type IncomingAccessRequest,
  type MemberRemoval,
  type TeamMember,
} from './teamModel';

export type { ClaimHint } from './claimHint';

/**
 * The Website's organiser self-serve reads and writes (Lever 2, W1). Every
 * write goes through a SECURITY DEFINER RPC in the admin repo; the only
 * direct table read is the public organiser search, which reads the same
 * columns the public organiser page already reads.
 */

type OrganiserLifecycle = 'draft' | 'pending_review' | 'live' | 'rejected' | 'paused' | 'ended' | string;

interface Decision {
  action: string;
  from_state: string | null;
  to_state: string | null;
  reason: string | null;
  created_at: string;
}

export interface HomeOrganiser {
  id: string;
  name: string;
  slug: string | null;
  avatar_url: string | null;
  city_id: string | null;
  lifecycle_status: OrganiserLifecycle;
  role: 'owner' | 'manager';
  latest_decision: Decision | null;
  series: HomeSeriesFull[];
  /** The owner and manager rows (admin D7); parse with parseTeam. Absent before D7. */
  team?: unknown;
}

export interface OrganiserHome {
  /** London calendar date the server computed the home for, YYYY-MM-DD. */
  today: string;
  organisers: HomeOrganiser[];
}

/** camelCase at this boundary: see the RPC-key note on fetchMyAccessRequests. */
export interface MyAccessRequest {
  requestId: string;
  organiserId: string;
  organiserName: string | null;
  status: 'open' | 'granted' | 'declined' | string;
  createdAt: string;
  /** When an admin or owner answered; null while open. */
  resolvedAt: string | null;
  /** Why it was declined, when the answerer left a note (list_organiser_access_requests_v1 'mine', read on prod 2026-10-31); null otherwise. */
  decisionNote?: string | null;
}

export type { ClaimCandidate, ClaimableOrganiser };

/** Prefix of every organiser-home query: what a write to an organiser or its series invalidates. */
export const ORGANISER_HOME_KEY = ['organiser-home'] as const;
export const organiserHomeQueryKey = (userId: string | undefined) => [...ORGANISER_HOME_KEY, userId] as const;
export const myAccessRequestsQueryKey = (userId: string | undefined) => ['my-access-requests', userId] as const;

export async function fetchOrganiserHome(): Promise<OrganiserHome> {
  const { data, error } = await supabase.rpc('organiser_home_v1');
  if (error) throw error;
  const home = (data ?? {}) as { today?: string; organisers?: HomeOrganiser[] };
  return {
    today: typeof home.today === 'string' ? home.today : '',
    organisers: Array.isArray(home.organisers) ? home.organisers : [],
  };
}

export async function fetchMyAccessRequests(): Promise<MyAccessRequest[]> {
  const { data, error } = await supabase.rpc('list_organiser_access_requests_v1', { p_scope: 'mine' });
  if (error) throw error;
  if (!Array.isArray(data)) return [];
  // The D4 RPCs key rows by `organiser_id` (an organiser_profiles id). This file
  // is the one place allowed to read that key (scripts/lint-runtime-architecture
  // .mjs bans the word app-wide for the legacy events.organiser_id columns), so
  // it maps to camelCase here and nothing downstream names it.
  return (data as Record<string, unknown>[]).map((row) => ({
    requestId: String(row.request_id),
    organiserId: String(row.organiser_id),
    organiserName: typeof row.organiser_name === 'string' ? row.organiser_name : null,
    status: String(row.status),
    createdAt: String(row.created_at),
    resolvedAt: typeof row.resolved_at === 'string' ? row.resolved_at : null,
    decisionNote: typeof row.decision_note === 'string' && row.decision_note.trim() ? row.decision_note.trim() : null,
  }));
}

export const organiserClaimHintQueryKey = (organiserId: string | undefined, userId: string | undefined) =>
  ['organiser-claim-hint', organiserId, userId ?? null] as const;

const CLAIM_HINTS: readonly ClaimHint[] = ['yours', 'managed', 'no_email', 'email_matches', 'email_differs'];

/**
 * organiser_claim_hints_v1's jsonb array -> Map keyed by organiser id. Lives here
 * because this file is the one place allowed to read the `organiser_id` key
 * (scripts/lint-runtime-architecture.mjs); unknown hints and malformed rows drop.
 */
export function parseClaimHints(raw: unknown): Map<string, ClaimHint> {
  const out = new Map<string, ClaimHint>();
  if (!Array.isArray(raw)) return out;
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const { organiser_id: id, hint: raw } = row as Record<string, unknown>;
    // Front door: this account's email matches and only the proof is missing. The same as a match: claim_organiser_v1 asks for the code.
    const hint = flags.organiserDoor && raw === 'email_matches_unproven' ? 'email_matches' : raw;
    if (typeof id === 'string' && CLAIM_HINTS.includes(hint as ClaimHint)) out.set(id, hint as ClaimHint);
  }
  return out;
}

// Not in the generated Database type yet (a bot regenerates it; never hand-edited), so this
// one call goes through a string-named boundary rather than an `as never` on the name,
// which check:rpc-typing forbids. Delete the cast when the types land.
type UntypedRpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null; status?: number }> };

/** The raised error with its HTTP status: "signed out" is the pair 401 and 42501 (doors/accessWords raisedReason). */
const withStatus = (error: object, status: number | undefined) => Object.assign(error, { status });

/** Signed-in only (anon is refused). Ids the caller may not see are omitted. At most 50 per call. */
export async function fetchClaimHints(organiserIds: readonly string[]): Promise<Map<string, ClaimHint>> {
  const ids = [...new Set(organiserIds)].slice(0, 50);
  if (ids.length === 0) return new Map();
  const { data, error, status } = await (supabase as unknown as UntypedRpc).rpc('organiser_claim_hints_v1', { p_organiser_ids: ids });
  if (error) throw withStatus(error, status);
  return parseClaimHints(data);
}

/** One organiser's hint; null when signed out, not visible, or the call failed (then only "ask to join" is offered). */
export async function fetchClaimHint(organiserId: string): Promise<ClaimHint | null> {
  try {
    return (await fetchClaimHints([organiserId])).get(organiserId) ?? null;
  } catch {
    return null;
  }
}

/** `%` and `_` are wildcards to ILIKE; a typed name means them literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

/** How many pages Find shows. The query and the screen both read this. */
export const FIND_LIMIT = 8;

export async function searchClaimableOrganisers(query: string, limit: number = FIND_LIMIT): Promise<ClaimableOrganiser[]> {
  const term = query.trim();
  if (term.length < 2) return [];
  const { data, error } = await supabase
    .from('organiser_profiles')
    .select('id, name, slug, avatar_url, city_id')
    .eq('lifecycle_status', 'live')
    .not(...NOT_DEACTIVATED)
    .ilike('name', `%${escapeLike(term)}%`)
    .order('name')
    .limit(limit);
  if (error) throw error;
  const rows = (data ?? []) as ClaimCandidate[];
  // The hint is computed in the database from the private claim email; a failed
  // hint call degrades to "no hint" (ask to join), never a failed search.
  const hints = await fetchClaimHints(rows.map((r) => r.id)).catch(() => new Map<string, ClaimHint>());
  return rows.map((r) => ({ ...r, hint: hints.get(r.id) ?? null }));
}

/** Which of these pages are switched off (is_active = false). A live page can be, and the server refuses to add one. */
export async function fetchDeactivatedPageIds(ids: string[]): Promise<string[]> {
  const { data, error } = await supabase.from('organiser_profiles').select('id').in('id', ids).eq('is_active', false);
  if (error) throw error;
  return ((data ?? []) as { id: string }[]).map((r) => r.id);
}

/** A live page in one town with (nearly) the same name (organiser_name_matches_v1). */
export interface NameMatch { id: string; name: string; city: string; claimed: boolean }
/** The server sorts an email match first. Answers [] when it says no (ok:false: signed out, flag off); throws when the call itself failed. */
export async function fetchNameMatches(name: string, cityId: string): Promise<NameMatch[]> {
  const { data, error, status } = await (supabase as unknown as UntypedRpc).rpc('organiser_name_matches_v1', { p_name: name, p_city: cityId });
  if (error) throw withStatus(error, status);
  const d = data as { ok?: unknown; items?: unknown } | null;
  if (d?.ok !== true || !Array.isArray(d.items)) return [];
  return (d.items as Record<string, unknown>[]).filter((r) => typeof r?.organiser_id === 'string' && r.organiser_id)
    .map((r) => ({ id: String(r.organiser_id), name: typeof r.display_name === 'string' ? r.display_name : name, city: typeof r.city === 'string' ? r.city : '', claimed: r.claimed === true }));
}

export async function claimOrganiser(organiserId: string) {
  const { data, error, status } = await supabase.rpc('claim_organiser_v1', { p_organiser_id: organiserId });
  if (error) throw withStatus(error, status);
  return data as { already_claimed: boolean };
}

export async function requestOrganiserAccess(organiserId: string, message: string) {
  const { data, error, status } = await supabase.rpc('request_organiser_access_v1', {
    p_organiser_id: organiserId,
    p_message: message.trim() || undefined,
  });
  if (error) throw withStatus(error, status);
  return data as { request_id: string; status: string };
}

export interface CreateOrganiserInput {
  name: string;
  cityId: string;
  /** The caller's own email, or empty for none (the server refuses any other). */
  contactEmail: string;
  instagram: string;
  website: string;
}

export async function createOrganiserProfile(input: CreateOrganiserInput) {
  const { data, error } = await supabase.rpc('create_organiser_profile_v1', {
    p_name: input.name.trim(),
    p_city_id: input.cityId,
    p_contact_email: input.contactEmail.trim() || undefined,
    p_instagram: input.instagram.trim() || undefined,
    p_website: input.website.trim() || undefined,
  });
  if (error) throw error;
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    organiserId: typeof row.organiser_id === 'string' ? row.organiser_id : null,
    slug: typeof row.slug === 'string' ? row.slug : null,
    lifecycleStatus: typeof row.lifecycle_status === 'string' ? row.lifecycle_status : 'draft',
  };
}

/** camelCase at this boundary, as for fetchMyAccessRequests. */
interface SubmittedOrganiser {
  organiserId: string;
  fromState: string;
  lifecycleStatus: string;
}

/**
 * Send a draft or rejected organiser for review (admin D6,
 * submit_organiser_profile_v1). The server moves it to pending_review and
 * records the submit; an owner or manager only.
 */
async function submitOrganiserProfile(organiserId: string): Promise<SubmittedOrganiser> {
  const { data, error } = await supabase.rpc('submit_organiser_profile_v1', { p_organiser_id: organiserId });
  if (error) throw error;
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    organiserId: typeof row.organiser_id === 'string' ? row.organiser_id : organiserId,
    fromState: String(row.from_state ?? ''),
    lifecycleStatus: typeof row.lifecycle_status === 'string' ? row.lifecycle_status : 'pending_review',
  };
}

// ---- W4/W5: the series page and one date --------------------------------------

export const seriesWorkspaceQueryKey = (seriesId: string | undefined, userId: string | null | undefined) => ['series-workspace', seriesId, userId ?? null] as const;
export const dateDetailQueryKey = (occurrenceId: string | undefined, userId: string | null | undefined) => ['date-detail', occurrenceId, userId ?? null] as const;

/**
 * The series with its programme and its dates (the newest 100, by date).
 * admin_event_workspace_p5 admits an organiser member of the series
 * (_assert_can_edit_series_p5); anyone else gets permission_denied.
 */
export async function fetchSeriesWorkspace(seriesId: string): Promise<SeriesWorkspace> {
  const { data, error } = await supabase.rpc('admin_event_workspace_p5', { p_series_id: seriesId });
  if (error) throw error;
  return parseWorkspace(data);
}

/** The server refused the stated viewer role: an admin reading an event they do not run. */
const isRoleRefusal = (e: unknown): boolean => JSON.stringify([(e as { message?: unknown } | null)?.message, e]).includes('viewer_role_mismatch');

/** One date as it stands, overrides included (event_view_p5, organiser viewer role). */
/** `role`: an admin reads as 'admin'; the server refuses 'organiser' from anyone who does not run the event. */
export async function fetchDateDetail(occurrenceId: string, role: 'organiser' | 'admin' = 'organiser'): Promise<DateDetail> {
  const { data, error } = await supabase.rpc('event_view_p5', {
    p_target: { occurrence_id: occurrenceId },
    p_viewer: { role },
  });
  // Asked again as admin: the server gives that only to an admin, so anyone else is refused twice.
  if (error && role === 'organiser' && isRoleRefusal(error)) return fetchDateDetail(occurrenceId, 'admin');
  if (error) throw error;
  return parseDateDetail(data);
}

const loadOrganiserEventView = batchLoader<{ occurrence_id: string }>(100, (targets) =>
  (supabase as unknown as UntypedRpc).rpc('event_view_batch_p5', { p_targets: targets, p_viewer: { role: 'organiser' } }));

/** fetchDateDetail for a list of dates: asked together, one call. */
export async function fetchDateDetailBatched(occurrenceId: string): Promise<DateDetail> {
  try {
    return parseDateDetail(await loadOrganiserEventView({ occurrence_id: occurrenceId }));
  } catch (e) {
    if (!isRoleRefusal(e)) throw e;
    return fetchDateDetail(occurrenceId, 'admin');
  }
}

/** Ways in: hide (or show again) "Pay at the door" for one night. */
export async function setNightNoDoor(occurrenceId: string, noDoor: boolean): Promise<void> {
  const { error } = await (supabase as unknown as UntypedRpc).rpc('organiser_set_night_no_door_v1', { p_occurrence_id: occurrenceId, p_no_door: noDoor });
  if (error) throw error;
}

export interface CancellationReason {
  key: string;
  label: string;
}

/** The reasons an owner may give (the server checks the label against this table). */
export async function fetchCancellationReasons(): Promise<CancellationReason[]> {
  const { data, error } = await supabase
    .from('cancellation_reasons')
    .select('key, label')
    .is('archived_at', null)
    .order('sort_order');
  if (error) throw error;
  return (data ?? []) as CancellationReason[];
}

export interface CommandResponse {
  ok: boolean;
  new_version?: number;
  data?: Record<string, unknown>;
}

export async function runSeriesCommand(env: CommandEnvelope): Promise<CommandResponse> {
  const { data, error } = await supabase.rpc('series_command_p5', { p_envelope: env as unknown as Json });
  if (error) throw error;
  return (data ?? { ok: true }) as unknown as CommandResponse;
}

/**
 * A repeating draft back to one date, keeping `occurrenceId`: series.upsert refuses that change (format_needs_collapse).
 * Its own RPC, open to the event's organiser; the rule goes and every other coming date is cancelled.
 */
export async function collapseToOneDate(seriesId: string, version: number, occurrenceId: string, key: string): Promise<CommandResponse> {
  const { data, error } = await supabase.rpc('admin_collapse_series_to_one_off_p5', { p_envelope: {
    target_id: seriesId, expected_version: version, idempotency_key: key,
    command: { kind: 'series.collapse_to_one_off', payload: { survivor_occurrence_id: occurrenceId } },
  } });
  if (error) throw error;
  return (data ?? { ok: true }) as unknown as CommandResponse;
}

/** What stops an admin changing this event's organiser or taking it back to draft: tickets on sale, and who is booked on coming dates. */
export interface ChangeBlocks { onSale: boolean; paid: number; passes: number; guestList: number; raffle: number }

/** Admin only. The generated types do not know this read yet. Anything but the full answer throws: a failed check blocks, never allows. */
export async function fetchChangeBlocks(seriesId: string): Promise<ChangeBlocks> {
  const db = supabase as unknown as { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };
  const { data, error } = await db.rpc('series_change_blocks_v1', { p_series_id: seriesId });
  if (error) throw error;
  const r = (data ?? {}) as Record<string, unknown>;
  const count = (k: string): number => {
    const n = r[k];
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new Error(`series_change_blocks_v1: no ${k}`);
    return n;
  };
  if (typeof r.on_sale !== 'boolean') throw new Error('series_change_blocks_v1: no on_sale');
  return { onSale: r.on_sale, paid: count('paid'), passes: count('passes'), guestList: count('guest_list'), raffle: count('raffle') };
}
export const changeBlocksKey = (seriesId: string) => ['series-change-blocks', seriesId] as const;

/** Can an admin restore this archived event: a past night can be proved. The server's answer (false for anyone else). */
export async function fetchCanRestore(seriesId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('admin_event_workspace', { p_series_id: seriesId, p_limit: 1 });
  if (error) throw error;
  return (data as { meta?: { can_restore?: unknown } } | null)?.meta?.can_restore === true;
}

/** series.restore_ended (admin only): an archived event comes back as finished. The counts are the server's. */
export async function restoreEndedSeries(seriesId: string, version: number, todaySession: 'ran' | 'not_running' | null, key: string) {
  const { data, error } = await supabase.rpc('series_command_p5', { p_envelope: {
    target_id: seriesId, expected_version: version, idempotency_key: key,
    command: { kind: 'series.restore_ended', payload: todaySession ? { today_session: todaySession } : {} },
  } });
  if (error) throw error;
  const r = (data as { data?: Record<string, unknown> } | null)?.data ?? {};
  const n = (v: unknown) => (typeof v === 'number' ? v : 0);
  const last = r.last_run_date ?? r.ended_on;
  return { lastNight: typeof last === 'string' ? last : null, happened: n(r.evidenced_nights), neverRan: n(r.phantom_nights), comingCancelled: n(r.future_nights) };
}

/** Copy an event into a new draft (series.duplicate): one key makes one copy, a retry answers with the same new id. */
export async function duplicateSeries(seriesId: string, copyDates: boolean, key: string): Promise<string> {
  const { data, error } = await supabase.rpc('admin_duplicate_event_p5', { p_envelope: {
    target_id: seriesId, idempotency_key: key, command: { kind: 'series.duplicate', payload: { copy_dates: copyDates } },
  } });
  if (error) throw error;
  const id = (data as { data?: { new_series_id?: unknown } } | null)?.data?.new_series_id;
  if (typeof id !== 'string') throw new Error('copy: no new event id');
  return id;
}

/**
 * S2.13: the same command for a page that is closing. `supabase.rpc` first awaits the auth lock
 * (`_getSessionToken` -> `auth.getSession()`), then sends a plain fetch; on unload the first never
 * finishes and the second is cancelled. This sends at once, with a token already in hand and
 * `keepalive: true` (as `src/lib/eventLinkClicks.ts`), so the request outlives the page.
 */
export async function runSeriesCommandKeepalive(env: CommandEnvelope, token: string): Promise<CommandResponse> {
  const base = String(import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '');
  const key = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '');
  const res = await fetch(`${base}/rest/v1/rpc/series_command_p5`, {
    method: 'POST',
    keepalive: true,
    // S2.14 N3 (review 2986-r1): the same schema header the normal send (postgrest-js) carries, so it is the same request
    headers: { 'Content-Type': 'application/json', 'Content-Profile': 'public', apikey: key, Authorization: `Bearer ${token}` },
    body: JSON.stringify({ p_envelope: env }),
  });
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  // the same error shape supabase.rpc throws (message, code, details, hint), so the hook reads it the same way
  if (!res.ok) throw Object.assign(new Error(typeof body?.message === 'string' ? body.message : `HTTP ${res.status}`), body ?? {});
  return (body ?? { ok: true }) as unknown as CommandResponse;
}

/**
 * Add next month (admin #3642): the next block of a course's weekly classes in ONE call, all or
 * nothing. The function builds its own series.add_block command, so the envelope carries none.
 * Through UntypedRpc until the generated types carry owner_add_next_block_v1.
 */
export async function runAddNextBlock(env: Omit<CommandEnvelope, 'command'>, firstDate: string, count: number, skip: string[]): Promise<CommandResponse> {
  const { data, error } = await (supabase as unknown as UntypedRpc).rpc('owner_add_next_block_v1', {
    p_envelope: env, p_first_date: firstDate, p_count: count, p_skip: skip,
  });
  if (error) throw error;
  return (data ?? { ok: true }) as unknown as CommandResponse;
}

export async function runOccurrenceCommand(env: CommandEnvelope): Promise<CommandResponse> {
  const { data, error } = await supabase.rpc('occurrence_command_p5', { p_envelope: env as unknown as Json });
  if (error) throw error;
  return (data ?? { ok: true }) as unknown as CommandResponse;
}

/**
 * An all-or-nothing batch save: every item's data, or a throw of the first refused item's own error (so the words are
 * the single call's words) with `batchIndex`, its place in the list. A refusal means NOTHING of this call was saved.
 */
function allSaved(answer: unknown, sent: number): unknown[] {
  const items = readBatchSave(answer, sent);
  const at = items.findIndex((i) => !i.ok);
  if (at >= 0) throw { ...((items[at].error ?? { message: 'save_refused' }) as object), batchIndex: at };
  if (items.some((i) => !i.saved)) throw new Error('save_unreadable');
  return items.map((i) => i.data);
}

/** organiser_date_commands_batch_v1's limit per call. */
export const DATE_COMMANDS_MAX = 100;

/** Many occurrence.cancel or series.add_date commands in one call, all or nothing. */
export async function runDateCommands(envs: CommandEnvelope[]): Promise<CommandResponse[]> {
  const { data, error } = await supabase.rpc('organiser_date_commands_batch_v1', { p_envelopes: envs as unknown as Json, p_all_or_nothing: true });
  if (error) throw error;
  return allSaved(data, envs.length) as CommandResponse[];
}

/** Several dates of one event in one call, all or nothing (admin_bulk_occurrence_command_p5): the envelope targets the EVENT at its version. */
export async function runBulkCommand(seriesId: string, version: number, command: BulkCommand, key: string): Promise<CommandResponse> {
  const { data, error } = await supabase.rpc('admin_bulk_occurrence_command_p5', {
    p_envelope: { target_id: seriesId, expected_version: version, idempotency_key: key, command },
  });
  if (error) throw error;
  return (data ?? { ok: true }) as unknown as CommandResponse;
}

/**
 * Series and date commands of ONE save, all or nothing (event_command_batch_p5). A refusal undoes every one and is the
 * refused command's own error; the server names its place as `batch_item:<n>` in DETAIL, read here into `batchIndex`.
 */
export const runCommandBatch = (envs: CommandEnvelope[]): Promise<CommandResponse[]> => runBatchItems(envs.map((envelope) => ({ envelope })));

/** `preview`: the server runs the whole batch and undoes it. `shown`: the dates the person was shown before a change of rule, and the reason for the booked ones. */
export interface BatchItem { envelope: CommandEnvelope; preview?: true; shown?: { remove: string[]; cancel: string[]; reason?: string } }

export async function runBatchItems(items: BatchItem[]): Promise<CommandResponse[]> {
  const { data, error } = await (supabase as unknown as UntypedRpc).rpc('event_command_batch_p5', { p_items: items });
  if (error) {
    const at = /^batch_item:(\d+)$/.exec(String((error as { details?: unknown }).details ?? ''));
    throw at ? Object.assign(error, { batchIndex: Number(at[1]) }) : error;
  }
  const results = (data as { results?: unknown } | null)?.results;
  if (!Array.isArray(results) || results.length !== items.length) throw new Error('save_unreadable');
  return results as CommandResponse[];
}

// ---- the programme of one date (admin 20261109560000) -------------------------

export const occurrenceProgrammeQueryKey = (occurrenceId: string | undefined) => ['occurrence-programme', occurrenceId] as const;

/**
 * organiser_get_occurrence_programme_v1 and organiser_set_occurrence_programme_v1
 * are not in the generated `Database` types until admin PR #668 is applied to
 * prod (types-drift regenerates them from the live schema). Until then they go
 * through this one narrow caller; the results are parsed by programmeModel, never
 * trusted as a typed shape. Swap for `supabase.rpc` once the types carry them.
 */
type ProgrammeRpc = (
  fn: 'organiser_get_occurrence_programme_v1' | 'organiser_set_occurrence_programme_v1' | 'organiser_search_people_v1',
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
const programmeRpc = (...args: Parameters<ProgrammeRpc>) => (supabase.rpc as unknown as ProgrammeRpc)(...args);

/** Every session of one date, in exactly the shape the save takes back (removed ones included). */
export async function fetchOccurrenceProgramme(occurrenceId: string): Promise<Programme> {
  const { data, error } = await programmeRpc('organiser_get_occurrence_programme_v1', { p_occurrence_id: occurrenceId });
  if (error) throw error;
  return parseProgramme(data);
}

const loadProgramme = batchLoader<string>(200, (ids) =>
  (supabase as unknown as UntypedRpc).rpc('organiser_occurrence_programmes_batch_v1', { p_occurrence_ids: ids }));

/** fetchOccurrenceProgramme for a list of dates: asked together, one call. */
export async function fetchOccurrenceProgrammeBatched(occurrenceId: string): Promise<Programme> {
  return parseProgramme(await loadProgramme(occurrenceId));
}

/**
 * Save the COMPLETE programme of one date (programmeModel.buildPayload): every
 * session the reader returned plus the new ones. A live date shows the change at
 * once. version_conflict when someone else saved first.
 */
export async function saveOccurrenceProgramme(occurrenceId: string, expectedVersion: number, sessions: WireSession[]): Promise<SaveResult> {
  const { data, error } = await programmeRpc('organiser_set_occurrence_programme_v1', {
    p_occurrence_id: occurrenceId,
    p_expected_version: expectedVersion,
    p_sessions: sessions,
  });
  if (error) throw error;
  return parseSaveResult(data);
}

/** The programmes of many dates in one call (the server takes at most 60), all or nothing. */
export async function saveOccurrenceProgrammes(items: { id: string; version: number; sessions: WireSession[] }[]): Promise<SaveResult[]> {
  const { data, error } = await supabase.rpc('organiser_set_occurrence_programmes_batch_v1', {
    p_items: items.map((i) => ({ occurrence_id: i.id, version: i.version, sessions: i.sessions })) as unknown as Json,
    p_all_or_nothing: true,
  });
  if (error) throw error;
  return allSaved(data, items.length).map(parseSaveResult);
}

// ---- the line-up picker (admin 20261109700000) ---------------------------------

export const searchPeopleQueryKey = (role: PeopleRole, term: string) => ['organiser-search-people', role, term] as const;

/** One person the picker offers: a teacher or DJ an organiser may put on a session. */
export interface PersonResult {
  id: string;
  /** The name the line-up shows for this role (a DJ's DJ name when they have one). */
  name: string;
  photoUrl: string | null;
  /** "Leeds" or "Leeds, GB"; null when not set. */
  place: string | null;
}

export const PEOPLE_SEARCH_MIN = 2;
const PEOPLE_SEARCH_LIMIT = 20;

/**
 * organiser_search_people_v1 (read-only; owners and managers): active, line-up
 * visible people holding the role, by name or DJ name. It refuses a query under
 * 2 characters, so a shorter one never calls it. Rows: id, display_name,
 * dj_name, photo_url, city_name, country_code, roles.
 */
export async function searchPeople(query: string, role: PeopleRole): Promise<PersonResult[]> {
  const term = query.trim().slice(0, 100);
  if (term.length < PEOPLE_SEARCH_MIN) return [];
  const { data, error } = await programmeRpc('organiser_search_people_v1', {
    p_query: term,
    p_role: role,
    p_limit: PEOPLE_SEARCH_LIMIT,
  });
  if (error) throw error;
  return mapPeopleRows(data, role);
}

/**
 * One page of organiser_search_people_v1 with an EMPTY query (browse, no typing).
 * Same row mapping as searchPeople. Needs the organiser_new_rules switch; with it
 * off the call raises, so callers treat a throw as "no rows".
 */
export async function browsePeoplePage(role: PeopleRole, offset: number): Promise<{ rows: PersonResult[]; count: number }> {
  const { data, error } = await programmeRpc('organiser_search_people_v1', {
    p_query: '',
    p_role: role,
    p_limit: PEOPLE_BROWSE_PAGE,
    p_offset: offset,
  });
  if (error) throw error;
  return { rows: mapPeopleRows(data, role), count: Array.isArray(data) ? data.length : 0 };
}

/** The server lists up to 200 when browsing, but PostgREST answers at most 100 rows a request. */
export const PEOPLE_BROWSE_PAGE = 100;

function mapPeopleRows(data: unknown, role: PeopleRole): PersonResult[] {
  if (!Array.isArray(data)) return [];
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  return (data as Record<string, unknown>[]).flatMap((row) => {
    const id = text(row.id);
    const display = text(row.display_name);
    const dj = text(row.dj_name);
    const name = role === 'djing' ? dj ?? display : display ?? dj;
    if (!id || !name) return [];
    const city = text(row.city_name);
    const country = text(row.country_code);
    return [{ id, name, photoUrl: text(row.photo_url), place: city ? (country ? `${city}, ${country}` : city) : null }];
  });
}

// ---- W3: create ----------------------------------------------------------------

/**
 * The create envelope's command: the payload the create screen built
 * (seriesCommands.createPayload) plus the organiser the series belongs to. The
 * server's create rule (admin migration 20261108180000, D-12) wants
 * `organiser_ids` naming exactly one organiser the caller owns or manages. That
 * key is the legacy column name scripts/lint-runtime-architecture.mjs bans
 * app-wide, so it is attached here, in the one allow-listed file, and nothing
 * else in the module spells it.
 */
export function createSeriesCommand(payload: Record<string, unknown>, organiserId: string): OwnerCommand {
  return upsertCommand({ ...payload, organiser_ids: [organiserId] });
}

/**
 * series.set_organisers (SW1, admin AW1): the complete, ordered list of organiser page ids
 * linked to the event. Built here for the same reason as createSeriesCommand: the list key
 * is the one the architecture lint bans everywhere else.
 */
export const setOrganisersCommand = (organiserIds: string[]): OwnerCommand => ({
  kind: 'series.set_organisers',
  payload: { organiser_ids: organiserIds },
});

/** The organiser page ids linked to a stored series row, in order (event_series_p5, read through the workspace). */
export const linkedOrganiserIds = (row: Record<string, unknown>): string[] =>
  Array.isArray(row.organiser_ids) ? row.organiser_ids.filter((v): v is string => typeof v === 'string') : [];

// ---- W6: team and access requests --------------------------------------------

export const incomingAccessRequestsQueryKey = (organiserId: string | undefined) =>
  ['incoming-access-requests', organiserId] as const;

/** The organiser's team as organiser_home_v1 lists it to an owner or manager. */
export const teamOf = (organiser: HomeOrganiser | null | undefined): TeamMember[] => parseTeam(organiser?.team);

/**
 * The OPEN requests to join one organiser, with the requester's email and
 * message (D4 'incoming' scope: an owner or manager of that organiser; anyone
 * else is refused not_authorised). The rows also carry organiser_id, which this
 * per-organiser read does not need, so the model never names it.
 */
export async function fetchIncomingAccessRequests(organiserId: string): Promise<IncomingAccessRequest[]> {
  const { data, error } = await supabase.rpc('list_organiser_access_requests_v1', {
    p_organiser_id: organiserId,
    p_scope: 'incoming',
  });
  if (error) throw error;
  return parseIncomingRequests(data);
}

export type AccessDecision = 'grant' | 'decline';

/**
 * Grant (as a manager: D-8 exposes owner and manager, and v1 adds managers
 * only) or decline a request. An owner of the organiser or an admin; a
 * manager is refused not_authorised. No note is sent in v1.
 */
export async function resolveAccessRequest(requestId: string, decision: AccessDecision) {
  const { data, error } = await supabase.rpc('resolve_organiser_access_request_v1', {
    p_request_id: requestId,
    p_decision: decision,
    ...(decision === 'grant' ? { p_member_role: 'manager' } : {}),
  });
  if (error) throw error;
  const row = (data ?? {}) as Record<string, unknown>;
  return { requestId, decision, memberRole: typeof row.member_role === 'string' ? row.member_role : null };
}

/**
 * Remove a member (an owner removes a manager) or leave (the caller names
 * themself). The server refuses the last owner (last_owner) and an owner
 * naming another owner (cannot_remove_owner); see teamErrorMessage.
 */
export async function removeOrganiserMember(organiserId: string, userId: string): Promise<MemberRemoval> {
  const { data, error } = await supabase.rpc('remove_organiser_member_v1', {
    p_organiser_id: organiserId,
    p_user_id: userId,
  });
  if (error) throw error;
  return parseRemoval(data, userId);
}

export const LIFECYCLE_LABEL: Record<string, string> = {
  draft: 'Draft',
  pending_review: 'In review',
  live: 'Live',
  rejected: 'Changes needed',
  paused: 'Paused',
  ended: 'Ended',
  archived: 'Archived',
};
