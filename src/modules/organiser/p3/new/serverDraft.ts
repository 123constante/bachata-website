/**
 * S2.2 (switch organiserDraftV2): a new event becomes a server draft as soon as it has a name and a live
 * organiser page, so nothing typed is lost. Pure model; useCreateSave runs it.
 *
 * Server codes (prod, read 2026-12-09): _assert_organiser_series_quota_p5 raises
 *   `permission_denied: quota_exceeded: organiser already has % open series (cap 25); ...`
 *   `permission_denied: quota_exceeded: organiser created % series in the last 24 hours (cap 20); ...`
 * and _cmd_series_upsert_p5 raises `permission_denied: series.upsert (create) needs a live organiser`
 * and `invalid_payload: name required`.
 */
import { commandErrorMessage, isNetworkFailure } from '../../shared/selfServeErrors';
import { P3_PATHS } from '../shell/paths';
import type { CreateDraft } from './model';

/** The organiser fields the rule reads (HomeOrganiser has them; `role` may carry a wider team role). */
export interface DraftOrganiser { lifecycle_status: string; role: string }

/** Only an owner or a manager creates; a contributor or an interim manager keeps today's Save path. */
export const CAN_CREATE_ROLES: readonly string[] = ['owner', 'manager'];

/**
 * True when the early create should run now: switch ON, a name that is not blank, a chosen live page the
 * person owns or manages, and the create not landed. The draft's seriesId is minted in the browser
 * (blankCreate), so "no seriesId yet" is the same fact as "not created": `created` is the one checked.
 * `isAdmin`: an admin making an event for a picked live page needs no role on it (the server lets them).
 */
export function shouldCreateNow(draft: Pick<CreateDraft, 'name' | 'created'>, organiser: DraftOrganiser | null, flagOn: boolean, isAdmin = false): boolean {
  if (!flagOn || !organiser) return false;
  if (!draft.name.trim()) return false;
  if (organiser.lifecycle_status !== 'live') return false;
  if (!isAdmin && !CAN_CREATE_ROLES.includes(organiser.role)) return false;
  return draft.created !== true;
}

export const QUOTA_COPY = {
  open: 'You have 25 open events. Delete a draft to start a new one.',
  daily: 'You have started 20 events today. Try again tomorrow or delete a draft.',
  deleteLink: 'Delete a draft',
} as const;

export const DELETE_DRAFT_TO = P3_PATHS.events;

export interface QuotaMessage { kind: 'open' | 'daily' | 'other'; text: string; showDeleteLink: boolean }

const OPEN_RE = /^(permission_denied: )?quota_exceeded: organiser already has \d+ open series/;
const DAILY_RE = /^(permission_denied: )?quota_exceeded: organiser created \d+ series in the last 24 hours/;

function messageOf(error: unknown): string {
  const m = error && typeof error === 'object' ? (error as { message?: unknown }).message : null;
  return typeof m === 'string' ? m.trim() : '';
}

/** The words for a refused create: the two caps by their real codes, anything else through commandErrorMessage. */
export function quotaMessage(error: unknown): QuotaMessage {
  const m = messageOf(error);
  if (OPEN_RE.test(m)) return { kind: 'open', text: QUOTA_COPY.open, showDeleteLink: true };
  if (DAILY_RE.test(m)) return { kind: 'daily', text: QUOTA_COPY.daily, showDeleteLink: false };
  return { kind: 'other', text: commandErrorMessage(error), showDeleteLink: false };
}

/** No signal: the shared rule (offline, or the request never reached the server). */
export const isOffline = (error: unknown): boolean => isNetworkFailure(error);

/** About 800 ms after the last keystroke. */
export const EARLY_CREATE_DEBOUNCE_MS = 800;
