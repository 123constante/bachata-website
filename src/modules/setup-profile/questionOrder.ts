// Which profile questions are still to ask, and in what order: the four basics, then the musts (no skip), then the
// ones that can be skipped. Pure: every page that counts, names or opens the questions reads this one copy.
import { appWelcomeHref } from '@/lib/accountRouting';
import { PROFILE_FIELDS, type ProfileField } from '@/lib/profileCompletion';

/** Must be answered, after the gate's four: the server's own names (profile_missing_v2), in the order they are asked. */
export const MUSTS = ['nationality', 'start_year', 'partner', 'whatsapp'] as const;
/** Can be skipped, in the order they are asked. */
export const EXTRAS = ['languages', 'styles', 'bio', 'instagram', 'surname', 'phone', 'display', 'songs', 'achievements', 'facebook', 'website'] as const;
export type MustKey = (typeof MUSTS)[number];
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
  nationality: 'Where are your roots?', start_year: 'How long have you been dancing?', partner: 'Looking for a dance partner?', whatsapp: 'What is your WhatsApp?',
};

/** "3 things left" and the next one's heading. Basics and musts only; null = none of them left. */
export const thingsLeft = (q: Pick<OrderedQuestions, 'basics' | 'musts'>): { left: number; next: string } | null => {
  const titles = [...q.basics.map((k) => BASIC_TITLE[k]), ...q.musts.map((k) => MUST_TITLE[k])];
  return titles.length > 0 ? { left: titles.length, next: titles[0] } : null;
};

/** On /app/welcome: a button asked for the questions, so only what is missing is asked, in the order above. */
export const ASK_PARAM = 'ask';
/** The questions, and back to `returnTo` after them. */
export const questionsHref = (returnTo: string): string => {
  const href = appWelcomeHref(returnTo);
  return `${href}${href.includes('?') ? '&' : '?'}${ASK_PARAM}=1`;
};

/** "Right after sign-up": the account is this new. */
const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;
export const accountAge = (createdAt: string | undefined): 'new' | 'older' | 'unknown' => {
  const at = createdAt ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(at)) return 'unknown';
  return Date.now() - at < NEW_ACCOUNT_MS ? 'new' : 'older';
};

/**
 * On the way to making or claiming an organiser page? Then nothing more is asked yet: the page comes first
 * (organiser/p3 OnboardingFlow asks as they leave its "live" screen). `o=` names a page that already exists.
 */
export const pageComesFirst = (target: string | null | undefined): boolean => {
  if (!target || /[?&]o=[^&#]/.test(target)) return false;
  return /^\/(account\/(o|p3)|start-organiser|invite)([/?#]|$)/i.test(target) || /[?&]claim=1([&#]|$)/.test(target);
};

/** /app/welcome asks only what is missing: opened from a button, or by a member past sign-up (/finish-profile sends them here). */
export const asksWhatIsMissing = (ask: string | null, createdAt: string | undefined, returnTo: string | null): boolean =>
  !pageComesFirst(returnTo) && (ask === '1' || accountAge(createdAt) === 'older');
