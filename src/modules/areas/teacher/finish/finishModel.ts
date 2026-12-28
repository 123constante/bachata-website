// The dancer profile part of the teacher and DJ details form: what differs from what is stored, and the server's refusals.
// Both save with save_my_dancer_profile_v2 (keys verified on prod: bio, instagram, website_url, whatsapp,
// show_whatsapp_publicly, hide_surname_publicly, avatar_url, based_city_id). NOT save_my_about_you_v1 (organisers only).
import { normalizeInstagramHandle } from '@/lib/instagramHandle';
import { normalizePhoneE164 } from '@/lib/phoneRules';
import { ROLE_ERROR_COPY, isSignInOver } from '../../shared/errorCopy';

export interface FinishPerson {
  bio: string | null;
  instagram: string | null;
  website_url: string | null;
  whatsapp: string | null;
  show_whatsapp_publicly: boolean;
  hide_surname_publicly: boolean;
  avatar_url: string | null;
  based_city_id: string | null;
}

const s = (v: unknown): string | null => (typeof v === 'string' ? v : null);
/** The dancer profile as this form reads it: an unexpected shape reads as not set. */
export const toFinishPerson = (d: Readonly<Record<string, unknown>>): FinishPerson => ({
  bio: s(d.bio), instagram: s(d.instagram), website_url: s(d.website_url), whatsapp: s(d.whatsapp),
  show_whatsapp_publicly: d.show_whatsapp_publicly === true, hide_surname_publicly: d.hide_surname_publicly === true,
  avatar_url: s(d.avatar_url), based_city_id: s(d.based_city_id),
});

/** The public page stays hidden until BOTH photo and city exist (server rule; we only say why). */
export const pageIsLive = (p: Pick<FinishPerson, 'avatar_url' | 'based_city_id'>): boolean => Boolean(p.avatar_url && p.based_city_id);

/**
 * The number to offer as "your WhatsApp?": the profile's own stored whatsapp, nothing else
 * (my_dancer_edit_v1 returns no other number; organiser_profiles.contact_phone is a business line and never an input).
 * Only a suggestion: it is used only after the teacher taps "Yes, use it".
 */
export const suggestedWhatsapp = (stored: string | null | undefined): string | null => {
  const t = typeof stored === 'string' ? stored.trim() : '';
  return t || null;
};

export type WhatsappChoice = 'none' | 'confirmed' | 'typed';

export interface AboutForm {
  bio: string; instagram: string; website: string; whatsapp: string;
  /** 'confirmed' = the teacher tapped "Yes, use it" on the found number; never inferred. */
  whatsappChoice: WhatsappChoice;
  showContact: boolean; hideSurname: boolean;
  /** Teacher tapped "Hide it", unticked the box, or chose "Use a different one" (the screen sets one state for all three). Only acts while no number is confirmed or typed. */
  unpublish?: boolean;
}

/** A stored number that is already public and has not been confirmed or replaced this session. */
export const publicUnconfirmed = (p: Pick<FinishPerson, 'whatsapp' | 'show_whatsapp_publicly'>, choice: WhatsappChoice): boolean =>
  choice === 'none' && p.show_whatsapp_publicly && Boolean(p.whatsapp?.trim());

const blank = (s: string) => (s.trim() === '' ? null : s.trim());

/** Diff-first: only keys that differ from what is stored. WhatsApp is sent only when confirmed or typed. */
export function buildAboutDelta(f: AboutForm, cur: FinishPerson): Record<string, unknown> {
  const d: Record<string, unknown> = {};
  const set = (k: keyof FinishPerson, v: string | boolean | null) => { if ((cur[k] ?? null) !== v) d[k] = v; };
  const bio = blank(f.bio); if (bio !== null || cur.bio) set('bio', bio);
  const ig = blank(f.instagram); if (ig !== null || cur.instagram) set('instagram', ig);
  const web = blank(f.website); if (web !== null || cur.website_url) set('website_url', web);
  const wa = f.whatsappChoice === 'none' ? null : blank(f.whatsapp);
  // Public only after the owner confirmed or typed a number: never from a stored, unconfirmed one.
  if (f.whatsappChoice !== 'none' && wa !== null) {
    set('whatsapp', wa);
    set('show_whatsapp_publicly', f.showContact);
  } else if (f.unpublish && publicUnconfirmed(cur, f.whatsappChoice)) {
    d.show_whatsapp_publicly = false;
  }
  set('hide_surname_publicly', f.hideSurname);
  return d;
}

export const buildPhotoCityDelta = (photoUrl: string, cityId: string, cur: Pick<FinishPerson, 'avatar_url' | 'based_city_id'>): Record<string, unknown> => {
  const d: Record<string, unknown> = {};
  if (photoUrl && photoUrl !== cur.avatar_url) d.avatar_url = photoUrl;
  if (cityId && cityId !== cur.based_city_id) d.based_city_id = cityId;
  return d;
};

/** Plain words per server refusal. Typed input is kept on every one of these. */
const MSG: Record<string, { field: 'bio' | 'instagram' | 'website' | 'whatsapp' | 'photo' | 'city' | null; text: string }> = {
  bio_has_link: { field: 'bio', text: 'Take links out of your short bio. Put them in the website box.' },
  bio_too_long: { field: 'bio', text: 'Your bio is too long. Keep it under 1,200 characters.' },
  invalid_handle: { field: 'instagram', text: 'Enter just your Instagram name, like yourname.' },
  invalid_instagram: { field: 'instagram', text: 'Enter just your Instagram name, like yourname.' },
  invalid_url: { field: 'website', text: 'Start your website with https://' },
  invalid_whatsapp: { field: 'whatsapp', text: 'Use the number with its country code, like +44 7700 900123.' },
  invalid_phone: { field: 'whatsapp', text: 'Use the number with its country code, like +44 7700 900123.' },
  whatsapp_not_allowed: { field: 'whatsapp', text: 'We could not save your WhatsApp number yet. Message us and we will sort it out. Everything you typed is kept.' },
  photo_required: { field: 'photo', text: 'Please add a photo.' },
  city_required: { field: 'city', text: 'Please pick your city.' },
  rate_limited: { field: null, text: 'That was a lot of saves. Wait a few minutes, then try again. Everything you typed is kept.' },
  not_signed_in: { field: null, text: `${ROLE_ERROR_COPY.not_signed_in} Everything you typed is kept.` },
};
export const SIGNED_OUT_WORDS = MSG.not_signed_in.text;
const NETWORK_MESSAGE = 'We could not reach the server. Check your connection and try again. Everything you typed is kept.';
const GENERIC_MESSAGE = 'That did not save. Try again. Everything you typed is kept.';

const PHOTO_URL_REFUSED = { field: 'photo' as const, text: 'That photo could not be used. Pick it again. Everything you typed is kept.' };

/** `details` is the server DETAIL: invalid_url names the key (website_url or avatar_url). */
export function refusalFor(message: string, details?: string | null): { field: NonNullable<(typeof MSG)[string]['field']> | null; text: string } {
  if (/(^|[^a-z_])invalid_url([^a-z_]|$)/.test(message) && /avatar/.test(details ?? '')) return PHOTO_URL_REFUSED;
  if (/failed to fetch|network|load failed|timeout|aborted/i.test(message)) return { field: null, text: NETWORK_MESSAGE };
  const code = Object.keys(MSG).find((c) => new RegExp(`(^|[^a-z_])${c}([^a-z_]|$)`).test(message));
  if (code) return MSG[code];
  return { field: null, text: isSignInOver(message) ? SIGNED_OUT_WORDS : GENERIC_MESSAGE };
}

/** save_my_dancer_profile_v2's own website rule, word for word. */
const WEBSITE_RULE = /^https?:\/\/[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$/i;

/** Answers in a patch the server is sure to refuse, by its own rules, so all are marked in one try. Never stricter than it. */
export function clearMistakes(patch: Readonly<Record<string, unknown>>): Record<string, string> {
  const sent = (k: string) => s(patch[k]) ?? '';
  const website = sent('website_url');
  return {
    ...(normalizeInstagramHandle(sent('instagram')).ok ? {} : { instagram: MSG.invalid_instagram.text }),
    ...(website && (website.length > 300 || !WEBSITE_RULE.test(website)) ? { website: MSG.invalid_url.text } : {}),
    ...(normalizePhoneE164(sent('whatsapp')).ok ? {} : { whatsapp: MSG.invalid_phone.text }),
  };
}

/** The dancer profile is not finished, so the teacher page cannot open: the needed answers this form can mark. */
export const missingNeeded = (p: Pick<FinishPerson, 'avatar_url' | 'based_city_id'>): Record<string, string> => ({
  ...(p.avatar_url ? {} : { photo: MSG.photo_required.text }),
  ...(p.based_city_id ? {} : { city: MSG.city_required.text }),
});
