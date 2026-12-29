import { DANCE_ROLES, type DanceRole } from '../../api/types';

/*
 * Sign-up poster (flags.dancerSignupPoster): one unsaved answer per step, kept in sessionStorage so it
 * survives a failed save, offline, reload, Back and a trip to another screen in the same tab. Keyed by
 * account and step; no account = no draft. Blocked, full or corrupt storage never throws, and a stored
 * value of the wrong shape reads as no draft. The caller clears a step only when its save succeeds.
 * Each draft carries the saved value it was typed over (`base`): when the saved value has changed since
 * (another screen saved it), the draft is stale and reads as none, so it never writes over newer data.
 */

export type PosterDrafts = {
  name: { first: string };
  city: { query: string; pick: { id: string; name: string } | null };
  lead: DanceRole;
  bio: { bio: string; link: string };
};
export type PosterDraftStep = keyof PosterDrafts;

const PREFIX = 'da-poster-draft';
const keyFor = (userId: string, step: PosterDraftStep) => `${PREFIX}:${userId}:${step}`;

const isStr = (v: unknown): v is string => typeof v === 'string';
const obj = (v: unknown): Record<string, unknown> | null => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

const VALID: { [S in PosterDraftStep]: (v: unknown) => boolean } = {
  name: (v) => isStr(obj(v)?.first),
  city: (v) => {
    const o = obj(v);
    const pick = o?.pick === null ? null : obj(o?.pick);
    return !!o && isStr(o.query) && (o.pick === null || (!!pick && isStr(pick.id) && isStr(pick.name)));
  },
  lead: (v) => (DANCE_ROLES as readonly unknown[]).includes(v),
  bio: (v) => isStr(obj(v)?.bio) && isStr(obj(v)?.link),
};

const fingerprint = (base: unknown): string => JSON.stringify(base ?? null);

/** The step's draft for this account over this saved value, or null (no account, none stored, unreadable, wrong shape, or stale). */
export const readPosterDraft = <S extends PosterDraftStep>(userId: string | null | undefined, step: S, base: unknown): PosterDrafts[S] | null => {
  if (!userId) return null;
  try {
    const raw = window.sessionStorage.getItem(keyFor(userId, step));
    if (raw === null) return null;
    const stored = obj(JSON.parse(raw));
    if (!stored || stored.base !== fingerprint(base)) return null;
    return VALID[step](stored.v) ? (stored.v as PosterDrafts[S]) : null;
  } catch {
    return null;
  }
};

/** Keeps the step's unsaved answer. Blocked or full storage: nothing kept, the flow carries on. */
export const writePosterDraft = <S extends PosterDraftStep>(userId: string | null | undefined, step: S, value: PosterDrafts[S], base: unknown): void => {
  if (!userId) return;
  try {
    window.sessionStorage.setItem(keyFor(userId, step), JSON.stringify({ v: value, base: fingerprint(base) }));
  } catch {
    /* blocked or full storage: the answer lives in the screen only, as before */
  }
};

/** Drops the step's draft (its save succeeded). */
export const clearPosterDraft = (userId: string | null | undefined, step: PosterDraftStep): void => {
  if (!userId) return;
  try {
    window.sessionStorage.removeItem(keyFor(userId, step));
  } catch {
    /* blocked storage: nothing was kept */
  }
};
