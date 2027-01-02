// Which profile questions are still to ask, and in what order: the four basics, then the musts (no skip), then the
// ones that can be skipped. Pure: every page that counts, names or opens the questions reads this one copy.
import { appWelcomeHref } from '@/lib/accountRouting';
import { PROFILE_FIELDS, type ProfileField } from '@/lib/profileCompletion';

/** Must be answered, after the gate's four: the server's own names (profile_missing_v2), in the order they are asked. */
export const MUSTS = ['start_year', 'partner', 'whatsapp'] as const;
/**
 * Once a must, now asked last in the sign-up and can be skipped (COUNTRY_COUNT, askCountry). Not in EXTRAS: what is in there is
 * offered to every member later and named on Home, and a person who finished before is never asked the country.
 * A server list that still names it is fine: a key outside these lists is left out.
 */
export const COUNTRY = 'nationality';
export const COUNTRY_COUNT = 'Last one, optional';
/** Can be skipped, in the order they are asked. */
export const EXTRAS = ['languages', 'styles', 'bio', 'instagram', 'surname', 'phone', 'display', 'songs', 'achievements', 'facebook', 'website'] as const;
export type MustKey = (typeof MUSTS)[number] | typeof COUNTRY;
export type ExtraKey = (typeof EXTRAS)[number];

export type MissingAnswers = { basics: readonly ProfileField[]; musts: readonly MustKey[]; extras: readonly ExtraKey[] };
export type OrderedQuestions = { basics: ProfileField[]; musts: MustKey[]; extras: ExtraKey[] };

/** Everything unanswered, in asking order. Only a question that can be skipped is ever left out for being skipped. */
export const orderedQuestions = (missing: MissingAnswers, skipped: readonly string[]): OrderedQuestions => ({
  basics: PROFILE_FIELDS.filter((k) => missing.basics.includes(k)),
  musts: MUSTS.filter((k) => missing.musts.includes(k)),
  extras: EXTRAS.filter((k) => missing.extras.includes(k) && !skipped.includes(k)),
});

/** The questions' own headings (a test reads them off the screens). */
export const BASIC_TITLE: Record<ProfileField, string> = {
  first_name: 'What do we call you?', based_city_id: 'Where do you dance?', dance_role: 'Lead, follow, or both?', avatar_url: 'Show us your face',
};
export const MUST_TITLE: Record<MustKey, string> = {
  nationality: 'Where are your roots?', start_year: 'When did you start dancing?', partner: 'Looking for a dance partner?', whatsapp: 'What is your WhatsApp?',
};

export const EXTRA_TITLE: Record<ExtraKey, string> = {
  languages: 'Which languages do you speak?', styles: 'Which styles do you dance?', bio: 'Say a little about you', instagram: 'What is your Instagram?',
  surname: 'What is your surname?', phone: 'What is your phone number?', display: 'What name goes on your page?', songs: 'Your favourite songs?',
  achievements: 'Any achievements?', facebook: 'What is your Facebook?', website: 'Do you have a website?',
};

/** The heading of the question that opens first, or null when nothing is left. */
export const firstTitle = (q: OrderedQuestions): string | null =>
  [...q.basics.map((k) => BASIC_TITLE[k]), ...q.musts.map((k) => MUST_TITLE[k]), ...q.extras.map((k) => EXTRA_TITLE[k])][0] ?? null;

/** "3 things left" and the next one's heading. Basics and musts only; null = none of them left. */
export const thingsLeft = (q: Pick<OrderedQuestions, 'basics' | 'musts'>): { left: number; next: string } | null => {
  const titles = [...q.basics.map((k) => BASIC_TITLE[k]), ...q.musts.map((k) => MUST_TITLE[k])];
  return titles.length > 0 ? { left: titles.length, next: titles[0] } : null;
};

/** The way out of "You're in" when it is an event page; null = not an event. One rule for the sign-up and the questions after it. */
export const eventWayOut = (end: string): 'Back to the event' | null => (/^\/event\//.test(end) ? 'Back to the event' : null);

/** The server kept the old first name: say so. Null = saved. Capitals alone are its own tidying, not a refusal. */
export const nameRefused = (sent: string | null | undefined, old: string | null | undefined, saved: string | null | undefined): string | null => {
  const same = (a: string | null | undefined, b: string | null | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
  if (!sent || same(sent, saved) || !same(old, saved)) return null;
  const kept = (saved ?? '').trim();
  return kept ? `That name did not pass our rules, so we kept ${kept}. Try another.` : 'That name did not pass our rules. Try another.';
};

/** On /app/welcome: a button asked for the questions, so only what is missing is asked, in the order above. */
export const ASK_PARAM = 'ask';
/** '1': the person pressed a button for them, so a failed read says so. 'signin': sent here at sign-in, so it carries on silently. */
export type AskedBy = '1' | 'signin';
/** The questions, and back to `returnTo` after them. */
export const questionsHref = (returnTo: string | null, by: AskedBy = '1'): string => {
  const href = appWelcomeHref(returnTo);
  return `${href}${href.includes('?') ? '&' : '?'}${ASK_PARAM}=${by}`;
};

/** "Right after sign-up": the account is this new. */
const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;
export const accountAge = (createdAt: string | undefined): 'new' | 'older' | 'unknown' => {
  const at = createdAt ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(at)) return 'unknown';
  return Date.now() - at < NEW_ACCOUNT_MS ? 'new' : 'older';
};

/**
 * On the way to an invite, a claim or an organiser page? Then the questions that can be skipped wait: the page comes
 * first (organiser/p3 OnboardingFlow asks as they leave its "live" screen). The must-answer ones are still asked. `o=` names a page that already exists.
 */
export const pageComesFirst = (target: string | null | undefined): boolean => {
  if (!target || /[?&]o=[^&#]/.test(target)) return false;
  return /^\/(account\/(o|p3)|start-organiser|invite)([/?#]|$)/i.test(target) || /[?&]claim=1([&#]|$)/.test(target);
};

/** /app/welcome asks only what is missing: opened from a button, at sign-in, or by a member past sign-up (/finish-profile sends them here). */
export const asksWhatIsMissing = (ask: string | null, createdAt: string | undefined): boolean =>
  ask === '1' || ask === 'signin' || accountAge(createdAt) === 'older';

/**
 * "You're in" comes after the musts and before the questions that can be skipped. What was pressed there, kept in this tab
 * per account: a reload opens the next question, not "You're in" again, and the end of the set-up does what was pressed.
 * The key starts with the answer drafts' prefix, which sign-out clears.
 */
export type YoureInTap = 'seen' | 'organiser';
const tapKey = (userId: string) => `da-poster-draft:youre-in:${userId}`;
export const readYoureInTap = (userId: string | null | undefined): YoureInTap | null => {
  if (!userId) return null;
  try {
    const v = sessionStorage.getItem(tapKey(userId));
    return v === 'seen' || v === 'organiser' ? v : null;
  } catch {
    return null;
  }
};
export const writeYoureInTap = (userId: string | null | undefined, tap: YoureInTap | null): void => {
  if (!userId) return;
  try {
    if (tap) sessionStorage.setItem(tapKey(userId), tap);
    else sessionStorage.removeItem(tapKey(userId));
  } catch {
    /* storage blocked: "You're in" shows once more at the end */
  }
};
