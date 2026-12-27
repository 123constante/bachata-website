import { supabase } from '@/integrations/supabase/client';
import { uploadToR2 } from '@/lib/uploadToR2';
import { liveSessionIs } from '@/components/profile/oldPhotoSheetModel';
import { DancerApiError } from '../../api/errors';
import { saveMyDancerProfile } from '../../api/rpc';
import type { MyDancerEdit } from '../../api/types';
import { plainUploadCause } from './uploadFailure';

/**
 * Replace the person's photo. The ORDER is the contract (brief W2d):
 *   1. upload the new JPEG            (uploadToR2 -> storage-sign-upload)
 *   2. save { avatar_url } at once    (replace-only: never null)
 *   3. delete the PREVIOUS own object (storage-delete-object), best effort
 * The old object is only deleted after the save succeeded, so a failure at any
 * earlier step leaves the person with the photo they had.
 * Every step has a time limit, so "Saving" always ends.
 */

const LIMIT_MS = { upload: 60_000, save: 20_000, tidy: 5_000 };

/** `work`, or a connection failure after `ms`. An answer that comes after that goes to `late` only. */
const inTime = <T>(work: Promise<T>, ms: number, late: (value: T) => void = () => {}): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    let over = false;
    const timer = setTimeout(() => {
      over = true;
      reject(new TypeError('photo step timed out')); // a TypeError reads as "check your connection"
    }, ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        if (over) late(value);
        else resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });

export type PhotoFlowDeps = {
  upload: (blob: Blob) => Promise<string>;
  /** Is this person still the one signed in? Asked just before the save, so a photo never lands on another account. */
  isSignedIn: (uid: string) => Promise<boolean>;
  save: (url: string, current: MyDancerEdit) => Promise<MyDancerEdit>;
  deleteOld: (url: string, uid: string) => Promise<void>;
  log: (message: string, detail?: unknown) => void;
};

export type PhotoFlowStage = 'upload' | 'save';

/** A failure that says which step broke, so the screen can keep the crop and retry the right half. */
export class PhotoFlowError extends Error {
  readonly stage: PhotoFlowStage;
  readonly cause: unknown;
  /** Set when the upload worked but the save did not: a retry saves this URL and does not upload again. */
  readonly uploadedUrl: string | null;
  constructor(stage: PhotoFlowStage, cause: unknown, uploadedUrl: string | null = null) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = 'PhotoFlowError';
    this.stage = stage;
    this.cause = cause;
    this.uploadedUrl = uploadedUrl;
  }
}

export type PhotoFlowResult = { profile: MyDancerEdit; uploadedUrl: string };

/** One accepted photo on its way: what already landed (also after a time limit) is never sent again by "Try again". */
type Attempt = {
  owner: string | null;
  onLateSave: (profile: MyDancerEdit) => void;
  /** The profile as it was at the first try: its photo is the one to delete. */
  current: MyDancerEdit | null;
  url: string | null;
  profile: MyDancerEdit | null;
};
const attempts = new WeakMap<Blob, Attempt>();

/** Starts this photo's memory afresh. `owner` picked it and it is saved to nobody else; `onLateSave` hears of a save that lands after its limit. */
export const rememberPhoto = (photo: Blob, owner: string | null, onLateSave: Attempt['onLateSave']): void => {
  attempts.set(photo, { owner, onLateSave, current: null, url: null, profile: null });
};

export const replacePhoto = async (
  input: {
    blob: Blob;
    current: MyDancerEdit;
    /** Who picked the photo. Left out: whoever rememberPhoto() named; nobody named = not saved. */
    owner?: string | null;
    uploadedUrl?: string | null;
    /** The save landed after its time limit: it is not sent again. */
    savedProfile?: MyDancerEdit | null;
    onLate?: (landed: { url?: string; profile?: MyDancerEdit }) => void;
  },
  deps: PhotoFlowDeps,
): Promise<PhotoFlowResult> => {
  const mine = attempts.get(input.blob);
  if (mine) mine.current ??= input.current;
  const current = mine?.current ?? input.current;
  const owner = input.owner ?? mine?.owner ?? null;
  const savedProfile = input.savedProfile ?? mine?.profile;
  let url = input.uploadedUrl ?? mine?.url ?? null;
  if (!url) {
    try {
      url = await inTime(deps.upload(input.blob), LIMIT_MS.upload, (late) => {
        if (mine) mine.url = late;
        input.onLate?.({ url: late });
      });
    } catch (err) {
      throw new PhotoFlowError('upload', plainUploadCause(err));
    }
  }
  if (mine) mine.url = url;
  let profile: MyDancerEdit;
  try {
    if (!owner || !(await inTime(deps.isSignedIn(owner), LIMIT_MS.tidy))) throw new DancerApiError('not_signed_in');
    profile = savedProfile ?? (await inTime(deps.save(url, current), LIMIT_MS.save, (late) => {
      if (mine) mine.profile = late;
      mine?.onLateSave(late);
      input.onLate?.({ profile: late });
    }));
  } catch (err) {
    throw new PhotoFlowError('save', err, url);
  }
  const previous = current.avatar_url;
  if (previous && previous !== url) {
    try {
      await inTime(deps.deleteOld(previous, current.user_id), LIMIT_MS.tidy);
    } catch (err) {
      // The save already succeeded; an orphaned old object is harmless. Never surfaced.
      deps.log('dancer-app photo: old object not deleted', err);
    }
  }
  return { profile, uploadedUrl: url };
};

/**
 * The storage key (`<bucket>/<path>`, what storage-sign-upload returns) for a public
 * URL, only when it sits under this person's own upload prefix `avatars/u/<uid>/`.
 * Anything else (admin-uploaded, legacy, another user's, malformed) is null: the
 * function refuses a whole batch if one key is foreign, so such a key is never sent.
 */
export const keyFromPublicUrl = (url: string | null | undefined, uid: string): string | null => {
  if (!url || !uid) return null;
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return null;
  }
  const key = pathname.replace(/^\/+/, '');
  return key.startsWith(`avatars/u/${uid}/`) && key.length > `avatars/u/${uid}/`.length ? key : null;
};

/**
 * storage-delete-object accepts ONLY `{ keys: string[] }` and lets a non-admin delete
 * keys under its own prefix. Sends nothing when the old photo is not the person's own.
 * Errors still throw; the flow swallows them (the save already succeeded).
 */
export const deleteOwnPhoto = async (publicUrl: string, uid: string): Promise<void> => {
  const key = keyFromPublicUrl(publicUrl, uid);
  if (!key) {
    console.warn('dancer-app photo: old photo is not under the own upload prefix; not deleted');
    return;
  }
  const { error } = await supabase.functions.invoke('storage-delete-object', { body: { keys: [key] } });
  if (error) throw error;
};

export const realPhotoDeps: PhotoFlowDeps = {
  upload: (blob) => uploadToR2(blob, 'avatars'),
  isSignedIn: liveSessionIs,
  save: (url, current) => saveMyDancerProfile({ avatar_url: url }, current),
  deleteOld: deleteOwnPhoto,
  log: (message, detail) => console.warn(message, detail),
};
