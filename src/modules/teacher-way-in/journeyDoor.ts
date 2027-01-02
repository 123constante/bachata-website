// THE way into the teacher + dancer journey (/teach/questions). Every door goes through openJourney: sign-up, "Do you teach?",
// Add your styles, claim links, the teacher area, the reminder email and the next visit. null = go on as today: the switch is
// off, the new database functions are not there, nothing compulsory is blank, or there was no clear answer. Never an error screen.
// Light on purpose: the reads load only when a door is used.
import { flags } from '@/lib/featureFlags';
import { currentPersonId } from '@/lib/personScopedStorage';
import { NO_ANSWERS, TEACH_QUESTIONS_PATH, readTeachDraft, typedOnly, writeTeachDraft, type TeachAnswers, type TeachDraft } from './draft';

/** A plain link into the journey for a signed-in person ("Add your styles"): the questions page asks the door itself. */
export const ADD_TEACHING_HREF = `${TEACH_QUESTIONS_PATH}?add=1`;

export const journeyOn = (): boolean => flags.teacherDancer && flags.teacherWayIn;

/**
 * add   = the person says they teach (a tick or a tap): asked also without a teaching role.
 * link  = a claim link just used, or the reminder email.
 * visit = nobody asked for it: the strictest rule (organiser setup first, once per visit).
 */
export type JourneyWay = 'add' | 'link' | 'visit';
/** organiser = holds an organiser role too: /account sends them to their organiser home. */
export type JourneyDue = { hasRole: boolean; missing: string[]; organiser?: boolean };
/** back = where Back on the first question goes. next = where the end goes instead of the finished page. */
export type JourneyDoor = { uid: string | null | undefined; way: JourneyWay; back: string; next?: string };

const CAP_MS = 8_000;

// ---- once per visit -------------------------------------------------------------------------
const ASKED = 'teach.asked:';
const PENDING = 'teach.pending:';
/** Blocked storage (in-app browsers): still once per page load. */
const askedHere = new Set<string>();

export const markVisit = (uid: string): void => {
  askedHere.add(uid);
  try { sessionStorage.setItem(ASKED + uid, '1'); } catch { /* the page-load mark above */ }
};
export const visitAsked = (uid: string): boolean => {
  if (askedHere.has(uid)) return true;
  try { return sessionStorage.getItem(ASKED + uid) === '1'; } catch { return false; }
};

/**
 * Said "I teach" on this phone and did not finish. The server cannot tell "no teaching role yet" from "switched off by an
 * admin", so without an active role only this mark brings the questions back.
 */
export const markPending = (uid: string): void => { try { localStorage.setItem(PENDING + uid, '1'); } catch { /* not brought back */ } };
export const clearPending = (uid: string): void => { try { localStorage.removeItem(PENDING + uid); } catch { /* nothing kept */ } };
export const isPending = (uid: string): boolean => { try { return localStorage.getItem(PENDING + uid) === '1'; } catch { return false; } };

// ---- the door -------------------------------------------------------------------------------
/** Is there something to ask this person? Reads only; null on any doubt. */
export async function journeyDue(uid: string | null | undefined, way: JourneyWay): Promise<JourneyDue | null> {
  if (!journeyOn() || !uid) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      import('./journeyDue').then((m) => m.readDue(uid, way)),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), CAP_MS); }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Coming in again is a new place in the phone's history: the end must not jump back to where the last try began. */
const enteredAgain = ({ from: _from, ...q }: TeachAnswers): TeachAnswers => q;

/** Writes the hand-off for the questions page and gives its address. What this person typed before is kept. */
export function startJourney({ uid, way, back, next }: JourneyDoor & { uid: string }, due: JourneyDue): string {
  const kept = readTeachDraft();
  const mine = kept && kept.uid === uid && !kept.q?.done ? kept : null;
  if (mine && way !== 'link') {
    writeTeachDraft({ ...mine, uid, back, next, hasRole: mine.hasRole || due.hasRole, ...(mine.q ? { q: enteredAgain(mine.q) } : {}) });
  } else {
    // A claim link can put another page under this account: only the typed answers go along.
    writeTeachDraft({ role: 'teaching', listed: false, profileId: null, claimId: null, name: '', city: '', uid, back, next, hasRole: due.hasRole, q: NO_ANSWERS, ...(mine?.j ? { j: typedOnly(mine.j) } : {}) });
  }
  markVisit(uid);
  return TEACH_QUESTIONS_PATH;
}

/** /teach itself (J1, J2): the page was claimed or a new teacher's email is proven, so nothing is read first. */
export function startFromTeach(uid: string | null, role: TeachDraft['role'], page: Pick<TeachDraft, 'listed' | 'profileId' | 'claimId' | 'name' | 'city'>): string {
  // Back from the questions because this page may be theirs: what they typed about their teaching goes with them.
  // Back from the first question and on again: the same journey, nothing typed is lost.
  // Only this person's: just after the email code the page may not hold the id yet, the auth listener does.
  const person = currentPersonId();
  const owner = uid ?? person ?? undefined;
  const found = readTeachDraft();
  // A draft that names nobody is only taken while nobody is known to be signed in.
  const kept = found && (found.uid ? found.uid === owner : !person) ? found : null;
  const asked = kept?.q;
  const sameWay = !!asked && !asked.done && kept.listed === page.listed && kept.profileId === page.profileId;
  const q = sameWay ? enteredAgain(asked) : asked?.dup ? { ...NO_ANSWERS, years: asked.years, styles: asked.styles, priv: asked.priv } : null;
  // The teacher + dancer journey: the whole of it, or what was typed when the page turned out to be another one.
  const j = !kept?.j ? undefined : sameWay ? kept.j : asked?.dup ? typedOnly(kept.j) : undefined;
  writeTeachDraft({ role, ...page, ...(owner ? { uid: owner } : {}), ...(q ? { q } : {}), ...(j ? { j } : {}) });
  if (uid && journeyOn()) markVisit(uid);
  return TEACH_QUESTIONS_PATH;
}

/** The address to go to, or null = go on as today. */
export async function openJourney(door: JourneyDoor): Promise<string | null> {
  const due = await journeyDue(door.uid, door.way);
  return due && door.uid ? startJourney({ ...door, uid: door.uid }, due) : null;
}

// ---- the next visit -------------------------------------------------------------------------
const HOME = [/^\/$/, /^\/city\/[^/]+$/, /^\/app$/, /^\/app\/(home|me)$/, /^\/account$/, /^\/account\/(dancer|areas|settings)$/];
/** Someone here for a task: that one is finished first, and the rest of this visit is left alone. */
const TASK = [/^\/claim(\/|$)/, /^\/invite(\/|$)/, /^\/join\//, /^\/door(\/|$)/, /^\/start-organiser$/, /^\/account\/p3\/start(\/|$)/];
const plain = (pathname: string) => pathname.toLowerCase().replace(/\/+$/, '') || '/';
/** Home, the dancer area's home and account pages only. Never tickets, the door, invites or claim links. */
export const mayAskOn = (pathname: string, search = ''): boolean => HOME.some((re) => re.test(plain(pathname))) && !new URLSearchParams(search).has('claim');
export const isTaskPage = (pathname: string): boolean => TASK.some((re) => re.test(plain(pathname)));
