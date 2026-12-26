// Prototype only. Made-up person and made-up answers: nothing is read, checked or sent.
import { createContext, type ReactNode } from 'react';
import { pictureBlob, pictureUrl, type PictureKind } from './pictures';

/* ---------- the five screens and every state the drawing can show ---------- */

export type ScreenId = 'app' | 'signup' | 'step' | 'finish' | 'teacher' | 'organiser' | 'raffle' | 'old';
export const SCREENS: { id: ScreenId; label: string; where: string }[] = [
  { id: 'app', label: 'Dancer app', where: 'Dancer app, photo screen' },
  { id: 'signup', label: 'Sign-up: photo', where: 'New dancer sign-up, 8 of 9, the photo screen' },
  { id: 'step', label: 'Sign-up: step 8', where: 'New dancer sign-up, 8 of 9, before and after the photo' },
  { id: 'finish', label: 'Set up my profile', where: 'Set up my profile, the photo question' },
  { id: 'teacher', label: 'Teacher', where: 'Teacher page, Finish your page' },
  { id: 'organiser', label: 'Organiser', where: 'Organiser sign-up, Your photo' },
  { id: 'raffle', label: 'Raffle', where: 'Raffle winner, Add a photo' },
  { id: 'old', label: 'Old photo', where: 'Old-photo sheet over the dancer app' },
];

/** What the made-up check answers. */
type Reply = 'ok' | 'zoom' | 'unchecked' | 'hang' | 'none' | 'many' | 'cut' | 'far' | 'turned' | 'drawn' | 'one-small' | 'too-many' | 'tomorrow';

export type Scene = {
  id: string;
  group: string;
  label: string;
  /** One line for the owner: the rule this state shows. */
  rule: string;
  picture: PictureKind;
  reply: Reply;
  /** The answer once "We are a couple act" is ticked (teacher page only). */
  couple?: Reply;
  upload?: 'fail' | 'hang' | 'signed-out';
  save?: 'fail';
  /** The background cut-out: never ends, or fails. Left out: it works. */
  cut?: 'hang' | 'fail';
  /** After the cut: tap "Keep original" or "Skip". */
  then?: 'face-keep' | 'face-skip';
  /** How far the drawing taps for you: stop before picking, at the crop box, or go on to "Use this photo". */
  stop?: 'pick' | 'crop';
  use?: boolean;
  twice?: boolean;
  wrongFile?: boolean;
  offline?: boolean;
  profileError?: boolean;
  hasPhoto?: boolean;
  only?: ScreenId[];
};

const COUPLE: ScreenId[] = ['teacher'];
/** Screens a person can reach with a photo already up. */
const HAS_PHOTO: ScreenId[] = ['app', 'signup', 'step', 'teacher', 'organiser', 'raffle'];
/** The dancer app's photo screen, in the app and on the sign-up walk: it uploads, then saves. */
const APP_PHOTO: ScreenId[] = ['app', 'signup'];
export const SCENES: Scene[] = [
  { id: 'start', group: 'Start', label: 'Before picking: the rule and examples', rule: 'The rule and five examples show before any photo is picked.', picture: 'front', reply: 'ok', stop: 'pick' },
  { id: 'replace', group: 'Start', label: 'Already has a photo', rule: 'A photo already live is not checked again. A new one is.', picture: 'front', reply: 'ok', stop: 'pick', hasPhoto: true, only: HAS_PHOTO },

  { id: 'checking', group: 'Checking', label: 'Checking the photo', rule: 'While we check, the screen says what we look at. Nothing is saved yet.', picture: 'front', reply: 'hang' },
  { id: 'slow', group: 'Checking', label: 'Check slow or failed: photo goes through', rule: 'A check that fails or takes over 8 seconds never blocks (shortened here).', picture: 'front', reply: 'unchecked' },

  { id: 'zoom', group: 'We fix it', label: 'Far but sharp: we zoom in', rule: 'Too far away: we zoom in first and show the result before anything is saved.', picture: 'far', reply: 'zoom' },
  { id: 'adjust', group: 'We fix it', label: 'Move and zoom by hand', rule: 'Every screen lets you drag and pinch the photo before the check.', picture: 'front', reply: 'ok', stop: 'crop' },
  { id: 'cut', group: 'We fix it', label: 'Face cut by the edge', rule: 'Face cut by the edge: refused, and "Move the photo" takes the same photo back to the box.', picture: 'cut', reply: 'cut' },

  { id: 'far', group: 'Refused', label: 'Too far away', rule: 'Too far away and a zoom would be blurry: refused.', picture: 'far', reply: 'far' },
  { id: 'turned', group: 'Refused', label: 'Turned to the side', rule: 'Head turned more than 35 degrees: refused.', picture: 'side', reply: 'turned' },
  { id: 'back', group: 'Refused', label: 'Back of the head', rule: 'No face points found: refused.', picture: 'back', reply: 'none' },
  { id: 'none', group: 'Refused', label: 'No person at all', rule: 'No face found: refused.', picture: 'view', reply: 'none' },
  { id: 'many', group: 'Refused', label: 'More than one person', rule: 'More than one person: refused.', picture: 'group', reply: 'many' },
  { id: 'drawn', group: 'Refused', label: 'Drawing or AI picture', rule: 'Claude checks during the upload, after the other rules pass. A drawing or AI picture is refused on the spot.', picture: 'toon', reply: 'drawn' },
  { id: 'twice', group: 'Refused', label: 'Refused twice: Message us', rule: 'From the second refusal a "Message us" link shows.', picture: 'side', reply: 'turned', twice: true },
  { id: 'tomorrow', group: 'Refused', label: 'Try again tomorrow', rule: 'After 10 drawing or AI refusals in one day the next photo is not checked and not saved. No photo yet: where a photo is needed, the page waits until tomorrow.', picture: 'front', reply: 'tomorrow' },
  { id: 'tomorrow-has', group: 'Refused', label: 'Try again tomorrow, old photo kept', rule: 'After 10 drawing or AI refusals in one day the next photo is not checked and not saved. The photo already up stays.', picture: 'front', reply: 'tomorrow', hasPhoto: true, only: HAS_PHOTO },

  { id: 'couple-ok', group: 'Couple act', label: 'Couple: accepted', rule: 'A couple act ticks the box: two people allowed, and the turn and far rules do not apply.', picture: 'couple', reply: 'many', couple: 'ok', only: COUPLE },
  { id: 'couple-small', group: 'Couple act', label: 'Couple: one face too small', rule: 'A couple photo still needs both faces big enough to see.', picture: 'couple-far', reply: 'many', couple: 'one-small', only: COUPLE },
  { id: 'couple-crowd', group: 'Couple act', label: 'Couple: more than two', rule: 'A couple photo is two people, no more.', picture: 'crowd', reply: 'many', couple: 'too-many', only: COUPLE },
  { id: 'couple-drawn', group: 'Couple act', label: 'Couple: drawing or AI', rule: 'Couples are not exempt from the real-photo rule.', picture: 'toon', reply: 'many', couple: 'drawn', only: COUPLE },

  { id: 'ok', group: 'Accepted', label: 'Accepted', rule: 'Background removed and already picked. One tap keeps the original. Nothing is saved before "Use this photo".', picture: 'front', reply: 'ok' },
  { id: 'bg-cutting', group: 'Background', label: 'Removing the background', rule: 'After the checks pass, the background is removed on the phone. "Skip" is offered while it works.', picture: 'front', reply: 'ok', cut: 'hang' },
  { id: 'bg-keep', group: 'Background', label: 'Keep original', rule: 'The person can keep the photo with its own background. The picked one is what every screen shows.', picture: 'front', reply: 'ok', then: 'face-keep' },
  { id: 'bg-skip', group: 'Background', label: 'Skipped', rule: 'Skip stops the cut-out and shows the photo as it is.', picture: 'front', reply: 'ok', cut: 'hang', then: 'face-skip' },
  { id: 'bg-failed', group: 'Background', label: 'Could not remove it', rule: 'A cut-out that fails or is too slow never blocks: the original is offered, with no choice to make.', picture: 'front', reply: 'ok', cut: 'fail' },
  { id: 'saving', group: 'Accepted', label: 'Saving', rule: 'While it uploads the buttons wait, so a second tap cannot send it twice.', picture: 'front', reply: 'ok', upload: 'hang', use: true },
  { id: 'saved', group: 'Accepted', label: 'Saved', rule: 'Saved: the new photo is in place (the dancer app goes back to where you came from; the old-photo sheet closes).', picture: 'front', reply: 'ok', use: true },

  { id: 'wrong', group: 'Problems', label: 'Not a picture file', rule: 'A file that is not a picture is turned away before any check.', picture: 'front', reply: 'ok', wrongFile: true },
  { id: 'upfail', group: 'Problems', label: 'Upload failed', rule: 'Upload failed: the photo and anything typed stay, and you can try again.', picture: 'front', reply: 'ok', upload: 'fail', use: true },
  { id: 'savefail', group: 'Problems', label: 'Uploaded but not saved', rule: 'Uploaded but not saved: "try again" saves the same photo, no second upload.', picture: 'front', reply: 'ok', save: 'fail', use: true, only: [...APP_PHOTO, 'old'] },
  { id: 'signedout', group: 'Problems', label: 'Signed out part-way', rule: 'Signed out part-way: we say so and offer sign in. Nothing is saved to the wrong person.', picture: 'front', reply: 'ok', upload: 'signed-out', use: true },
  { id: 'offline', group: 'Problems', label: 'No signal', rule: 'No signal: the screen says so before you try to save.', picture: 'front', reply: 'ok', offline: true },
  { id: 'noprofile', group: 'Problems', label: 'Profile did not load', rule: 'Profile did not load: no photo can be saved until it does.', picture: 'front', reply: 'ok', stop: 'pick', profileError: true, only: APP_PHOTO },
];

/** Step 8 itself only shows the photo or asks for one; the uploading happens on the photo screen. */
const STEP_ONLY = ['start', 'replace'];
export const scenesFor = (screen: ScreenId): Scene[] => SCENES.filter((s) => (screen === 'step' ? STEP_ONLY.includes(s.id) : !s.only || s.only.includes(screen)));

/** The address bar picks the state: #screen/state. */
const [hashScreen, hashScene, hashBar] = (typeof location === 'undefined' ? '' : location.hash.slice(1)).split('/');
/** #screen/state/bare: the screen alone, as a phone shows it (no bar on top taking room). */
export const bare = hashBar === 'bare';
export const screen: ScreenId = SCREENS.find((s) => s.id === hashScreen)?.id ?? 'app';
export const scene: Scene = scenesFor(screen).find((s) => s.id === hashScene) ?? SCENES[0];

const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
const never = <T,>() => new Promise<T>(() => undefined);
const CHECK_MS = 1400;
const SEND_MS = 900;
const CUT_MS = 900;
/** The one colour every cut-out sits on (the site's orange). */
const CUT_COLOUR = '#ffa600';

/** Stands in for lib/photoCutout: the person on the site colour, or null = no cut-out. */
export const cutOutPhoto = async (_photo: Blob): Promise<Blob | null> => {
  if (scene.cut === 'hang') return never();
  await wait(CUT_MS);
  return scene.cut === 'fail' ? null : pictureBlob(scene.reply === 'zoom' ? 'front' : scene.picture, CUT_COLOUR);
};

/* ---------- the made-up person ---------- */

const user = { id: 'made-up-user', email: 'maya@example.com', user_metadata: {} };
export const useAuth = () => ({ user, session: { user }, isLoading: false, authStatus: 'ready', signOut: async () => 'signed-out' as const, retryAuth: () => undefined });
export const ProfileGateContext = createContext(null);
export const AUTH_RESOLVE_TIMEOUT_MS = 8000;
export const AuthProvider = ({ children }: { children: ReactNode }) => children;

/** The photo this made-up person already has, in the states that need one. */
export const livePhoto: string | null = scene.hasPhoto ? pictureUrl('front') : screen === 'old' ? pictureUrl('group') : null;

export const dancer = {
  profile_id: 'made-up-profile', user_id: user.id, display_name: 'Maya', first_name: 'Maya', surname: 'Reyes',
  hide_surname_publicly: true, based_city_id: 'made-up-city', city_name: 'London', dance_role: 'Follower',
  nationality: null, languages: [], bio: null, instagram: null, facebook: null, website_url: null, whatsapp: null,
  show_whatsapp_publicly: false, avatar_url: livePhoto, dance_started_year: null, favorite_styles: [], favorite_songs: [],
  achievements: [], achievements_dated: [], other_roles: [], buyer_roles: [], is_active: true, erase_requested_at: null,
  linked_from_admin: false, complete: false, strength: { pct: 55, next_step: 'photo', missing: ['photo'] },
};
export const myDancerEditKey = (id: string | null | undefined) => ['my-dancer-edit', id ?? null] as const;
export const fetchMyDancerEdit = async () => dancer;
export const useMyDancerEdit = () => (scene.profileError
  ? { data: undefined, isLoading: false, isPending: false, isError: true, isSuccess: false, isFetching: false, error: new Error('made-up'), refetch: async () => ({ data: undefined }) }
  : { data: dancer, isLoading: false, isPending: false, isError: false, isSuccess: true, isFetching: false, error: null, refetch: async () => ({ data: dancer }) });
// The real hook hands back the cache write itself (PhotoScreen calls it with the saved profile).
export const usePutMyDancerEdit = () => Object.assign(() => undefined, { mutateAsync: async () => dancer, mutate: () => undefined, isPending: false, reset: () => undefined });
export const resetDancerGate = () => undefined;
export const writeMyDancerEdit = () => undefined;
export const resetStrength70ForTests = () => undefined;

export const dancerAreaGateKey = (id: string | null | undefined) => ['made-up-gate', id ?? null] as const;
export const useDancerArea = () => ({ status: 'ready' as const, open: true, allowed: true });

/** The teacher page's made-up details: words written, no photo yet, city set. */
export const wizardDancer = {
  first_name: 'Maya', bio: 'I teach bachata in London on Tuesdays.', instagram: null, website_url: null, whatsapp: null,
  // With a photo already there the city is left empty, so the page still asks to be finished.
  show_whatsapp_publicly: false, hide_surname_publicly: true, avatar_url: livePhoto, based_city_id: scene.hasPhoto ? null : 'made-up-city', other_roles: ['teacher'],
};

/** The raffle step's made-up night. */
export const raffleNight = { date: 'Sat 9 Jan', title: 'Made-up Bachata Night' };

/* ---------- the face check (stands in for lib/faceFrame) ---------- */

export const frameFacePhoto = async (_file: Blob, opts?: { faces?: 1 | 2; scale?: number }) => {
  const reply: Reply = opts?.faces === 2 ? scene.couple ?? 'ok' : scene.reply;
  if (reply === 'hang') return never();
  await wait(reply === 'unchecked' ? CHECK_MS * 2 : CHECK_MS);
  if (reply === 'ok' || reply === 'unchecked' || reply === 'tomorrow') return { kind: reply };
  if (reply === 'zoom') return { kind: 'zoom', square: { x: 352, y: 310, side: 320 }, width: 1024, height: 1024, blob: await pictureBlob('front') };
  return { kind: 'refused', reason: reply };
};
/** Where the face sits in each made-up picture, as a fraction of it. Left out: no face found. */
const FACE_AT: Partial<Record<PictureKind, [number, number]>> = {
  front: [512, 440], side: [530, 440], far: [512, 470], cut: [70, 440],
  group: [512, 470], couple: [330, 470], 'couple-far': [360, 470], crowd: [390, 480],
};
export const findFace = async (_photo: unknown) => {
  const at = FACE_AT[scene.picture];
  return at ? { x: at[0] / 1024, y: at[1] / 1024 } : null;
};
export const judgeFrame = () => ({ kind: 'ok' });
export const mergeBoxes = <T,>(boxes: T[]) => boxes;
export const ovalOffPicture = () => false;

/* ---------- the upload (stands in for lib/uploadToR2) ---------- */

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const signUploadMessage = (status: number) => (status === 401
  ? 'Your session has expired. Please sign in again, then retry the upload.'
  : 'Photo upload failed. Check your connection and try again.');
export const uploadToR2 = async (file: Blob): Promise<string> => {
  if (scene.upload === 'hang') return never();
  await wait(SEND_MS);
  if (scene.upload === 'fail') throw new TypeError('Failed to fetch');
  // The old-photo sheet finds out after the upload, when it asks who is signed in (liveSessionIs below).
  if (scene.upload === 'signed-out' && screen !== 'old') throw new Error(signUploadMessage(401));
  return URL.createObjectURL(file);
};

/** The photo a made-up save put in place (sign-up goes back to step 8 and shows it). */
export const saved: { url: string | null } = { url: null };

/** The dancer app photo screen's upload-then-save, made up (stands in for realPhotoDeps). */
export const fakePhotoFlow = {
  upload: (blob: Blob) => uploadToR2(blob),
  save: async <T extends object>(url: string, current: T) => {
    await wait(SEND_MS);
    if (scene.save === 'fail') throw new Error('made-up save failure');
    saved.url = url;
    return { ...current, avatar_url: url };
  },
  deleteOld: async () => undefined,
  log: () => undefined,
};

/* ---------- the old-photo sheet's data (stands in for oldPhotoSheetModel) ---------- */

export type MyPhotoFlag = { flagged: boolean; photoUrl: string | null };
export const liveSessionIs = async () => scene.upload !== 'signed-out';
export const oldPhotoSheetPathAllowed = () => true;
export const parseMyPhotoFlag = (): MyPhotoFlag => ({ flagged: screen === 'old', photoUrl: null });
export const shouldShowOldPhotoSheet = () => screen === 'old';
export const oldPhotoSheetSeen = () => false;
export const markOldPhotoSheetSeen = () => undefined;
export const resetOldPhotoSheetSeenForTests = () => undefined;
/** The made-up old photo: a group shot, which the rule no longer allows. */
export const fetchOldPhoto = async (): Promise<string | null> => (screen === 'old' ? pictureUrl('group') : null);
export const saveNewAvatar = async (): Promise<void> => {
  await wait(SEND_MS);
  if (scene.save === 'fail') throw new Error('made-up save failure');
};

/* ---------- the database ---------- */

/** A database client that answers "nothing" to everything. */
const nothing = (): unknown => new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (ok: (v: unknown) => void) => ok({ data: null, error: null })
    : k === 'getSession' ? async () => ({ data: { session: { user } }, error: null })
    : k === 'onAuthStateChange' ? () => ({ data: { subscription: { unsubscribe() {} } } })
    : nothing()),
  apply: () => nothing(),
});
export const supabase = nothing();
export const getSupabase = async () => supabase;
export default supabase;
