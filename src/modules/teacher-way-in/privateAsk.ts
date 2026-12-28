// Private lessons: the lists the sign-up questions offer, and the link the "Ask about lessons" button opens.
// No saving here. The public value is typed by the teacher for this button; it is never the sign-in phone or email.
import { buildWhatsAppHref, isValidEmail } from '@/lib/contactValidation';

export const LESSON_KINDS = ['One-to-one', 'Couple', 'Small group', 'Wedding dance'] as const;
export const LESSON_PLACES = ['My studio', 'Your home', 'Online'] as const;
export const AT_HOME = 'Your home';
export const ONLINE = 'Online';
export const TRAVEL_MILES = [3, 5, 10, 20] as const;
/** Optional one-tap facts for the Private lessons box. */
export const LESSON_FACTS = ['Complete beginners welcome', 'No partner needed'] as const;
export const FIRST_LESSON = ['Free', 'Discounted', 'Normal price'] as const;
export const TEACH_ROLES = ['Lead', 'Follow', 'Both'] as const;
/** "What happens in your first lesson?": one short line. */
export const FIRST_PLAN_MAX = 140;

export type AskWay = 'whatsapp' | 'instagram' | 'email';

export const ASK_WAYS: readonly { way: AskWay; name: string; label: string; placeholder: string; bad: string; opens: string }[] = [
  { way: 'whatsapp', name: 'WhatsApp', label: 'WhatsApp number for students', placeholder: '+44 7700 900123', bad: 'Type the number with its country code, like +44 7700 900123.', opens: 'Opens WhatsApp with a message ready' },
  { way: 'instagram', name: 'Instagram', label: 'Instagram name', placeholder: '@yourname', bad: 'Type your Instagram name, like @yourname. No spaces.', opens: 'Opens Instagram' },
  { way: 'email', name: 'Email', label: 'Email for students', placeholder: 'lessons@example.com', bad: 'That email does not look right. Check it and try again.', opens: 'Opens an email with a message ready' },
];

export const ASK_MESSAGE = 'Hi! I saw your page on Bachata Calendar. I would like to ask about private lessons.';

const INSTAGRAM_NAME = /^[A-Za-z0-9._]{1,30}$/;

/** The link the button opens, built only from a value that passes its check. null = the value is not usable. */
export function askHref(way: AskWay, value: string): string | null {
  const v = value.trim();
  if (way === 'whatsapp') {
    const href = v.startsWith('+') ? buildWhatsAppHref(v) : null;
    return href ? `${href}?text=${encodeURIComponent(ASK_MESSAGE)}` : null;
  }
  if (way === 'email') {
    return isValidEmail(v) ? `mailto:${v}?subject=${encodeURIComponent('Private lessons')}&body=${encodeURIComponent(ASK_MESSAGE)}` : null;
  }
  const name = v.replace(/^@/, '');
  return INSTAGRAM_NAME.test(name) ? `https://ig.me/m/${name}` : null;
}

/** An area is asked for unless every lesson is online. */
export const areaNeeded = (places: readonly string[]): boolean => places.some((p) => p !== ONLINE);

/** The optional price box: empty = null ("Ask for price"), whole pounds 1 to 999 = the number, anything else = 'bad'. */
export function priceOf(text: string): number | null | 'bad' {
  const v = text.trim().replace(/^\u00A3/, '').trim();
  if (!v) return null;
  if (!/^\d{1,3}$/.test(v) || Number(v) < 1) return 'bad';
  return Number(v);
}
