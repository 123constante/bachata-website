import { getSupabase } from '@/integrations/supabase/getSupabase';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';

/**
 * True only when the auth client's live session belongs to `userId` right now. Read at
 * save time, never from a ref, prop or hook value: AppChrome remounts the sheet per user
 * (key={userId}), so an unmounted sheet would hold the old id. No session or an error
 * reading it: false (save nothing).
 */
export async function liveSessionIs(userId: string): Promise<boolean> {
  try {
    const { data, error } = await (await getSupabase()).auth.getSession();
    return !error && data.session?.user.id === userId;
  } catch {
    return false;
  }
}

/**
 * The old-photo sheet's rules and server calls (brief face-photo2-s5;
 * specs 23-27). Pure where it can be, so the tests can walk every case.
 *
 * get_my_photo_flag_v1() (prod, read 2026-12-16): no arguments, returns
 * { flagged: boolean }, true only while an open admin 'not_a_portrait' flag's photo_url
 * equals the caller's dancer_profiles.avatar_url. The sheet also compares a photo_url the
 * answer may carry, so a later RPC that returns it is held to the same rule here.
 */

/** Sign-in, sign-up and the screens that already pick a photo: never the sheet. */
const NO_SHEET = [
  /^\/auth(\/|$)/,
  /^\/finish-profile\/?$/,
  /^\/app\/(welcome|me\/photo|me\/edit)(\/|$)/,
  /^\/claim\//,
  /^\/join\//,
  /^\/invite(\/|$)/,
  /^\/raffle\/(win|door|gift)\//,
  /^\/start-organiser\/?$/,
  /^\/add-events\/?$/,
  /^\/add-course\/?$/,
  /^\/teach(\/|$)/,
  /^\/door(\/|$)/,
  /^\/account\/(t|dj)\/?$/,
  /\/you\/details\/?$/,
  /^\/account\/p3\/start(\/|$)/,
  /^\/account\/(new|continue|restore|deleted)\/?$/,
  /^\/account\/settings\/delete\/?$/,
];

export function oldPhotoSheetPathAllowed(pathname: string): boolean {
  const p = pathname.toLowerCase();
  return !NO_SHEET.some((re) => re.test(p));
}

export type MyPhotoFlag = { flagged: boolean; photoUrl: string | null };

export function parseMyPhotoFlag(raw: unknown): MyPhotoFlag {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    flagged: o.flagged === true,
    photoUrl: typeof o.photo_url === 'string' ? o.photo_url : null,
  };
}

const clean = (url: string | null | undefined): string => (typeof url === 'string' ? url.trim() : '');

/** Show only while the flagged photo is the one still up. */
export function shouldShowOldPhotoSheet(flag: MyPhotoFlag, avatarUrl: string | null): boolean {
  const avatar = clean(avatarUrl);
  if (!flag.flagged || !avatar) return false;
  return flag.photoUrl === null || clean(flag.photoUrl) === avatar;
}

/** Once per visit (this tab): the key is per person. Storage can throw; memory backs it. */
const seenInMemory = new Set<string>();
const seenKey = (userId: string) => `oldPhotoSheet.seen.${userId}`;

export function oldPhotoSheetSeen(userId: string): boolean {
  if (seenInMemory.has(userId)) return true;
  try {
    return sessionStorage.getItem(seenKey(userId)) === '1';
  } catch {
    return false;
  }
}

export function markOldPhotoSheetSeen(userId: string): void {
  seenInMemory.add(userId);
  try {
    sessionStorage.setItem(seenKey(userId), '1');
  } catch {
    /* memory holds it for this page load */
  }
}

/** Tests only. */
export function resetOldPhotoSheetSeenForTests(): void {
  seenInMemory.clear();
}

/** The flag, then (only when flagged) the photo now up. Null: nothing to show. */
export async function fetchOldPhoto(): Promise<string | null> {
  const f = await rpcLoose('get_my_photo_flag_v1');
  if (f.error) throw new Error(f.error.message);
  const flag = parseMyPhotoFlag(f.data);
  if (!flag.flagged) return null;
  const d = await rpcLoose('my_dancer_edit_v1');
  if (d.error) throw new Error(d.error.message);
  const row = d.data && typeof d.data === 'object' ? (d.data as Record<string, unknown>) : {};
  const avatar = typeof row.avatar_url === 'string' ? row.avatar_url : null;
  return shouldShowOldPhotoSheet(flag, avatar) ? clean(avatar) : null;
}

const NOTE_LIMIT_MS = 2500;
/**
 * Tells the server whether an uploaded photo's background is off, before its url is handed on to be saved.
 * Never throws and never holds the photo longer than the limit: a refused, missing or slow note changes nothing.
 */
export async function notePhotoBackground(url: string, background: 'removed' | 'as-is'): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      rpcLoose('note_my_photo_background_v1', { p_url: url, p_background: background }),
      new Promise<void>((resolve) => { timer = setTimeout(resolve, NOTE_LIMIT_MS); }),
    ]);
  } catch {
    /* the photo matters more than the note */
  } finally {
    clearTimeout(timer);
  }
}

/** The new photo's URL onto the profile: the one changed key (save_my_dancer_profile_v2 is diff-first). */
export async function saveNewAvatar(url: string): Promise<void> {
  const r = await rpcLoose('save_my_dancer_profile_v2', { p_payload: { avatar_url: url } });
  if (r.error) throw new Error(r.error.message);
}
