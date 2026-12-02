/**
 * W2c: the ONE mapping for every fact the Me and Edit screens both show
 * (name, "Leader \u00B7 London", the next-step button, the dancing-since bands) and
 * every rule the Edit form enforces before it asks the server. Pure functions,
 * no React, so the tests can table-drive them.
 *
 * Strength is NEVER computed here: it is `profile.strength` from the server.
 */
import { GOING_CHECKIN_ENABLED } from '@/lib/goingCheckin';
import { diffDelta, sameValue } from '../../api/delta';
// Client-side refusals read the SAME copy the DB's refusal maps to (one mapping, api/errors.ts).
import { copyFor } from '../../api/errors';
import { checkInstagramField, instagramProfileLinkHandle, stripInstagram } from '@/lib/instagramHandle';
import { normalizePhoneE164 } from '@/lib/phoneRules';
import type { DancerDelta, DanceRole, DatedAchievement, MyDancerEdit, SaveKey } from '../../api/types';
import { EDIT_PATH, nextStepFor, nextStepLine, roleLabel, type EditFocus, type NextStepProfile } from '../../api/nextStep';
import { ownPublicName } from '../../api/publicName';
import { achievementYearsFlag } from '../edit/achievementYearsFlag';

// The shared vocabulary (api/nextStep.ts, review S2), re-exported for the Me / Edit screens.
export {
  EDIT_PATH,
  NEXT_STEP,
  PHOTO_PATH,
  ROLE_CHOICES,
  YEAR_BANDS,
  bandForYear,
  roleLabel,
  yearForBand,
  type EditFocus,
  type YearBand,
} from '../../api/nextStep';

export const BIO_MAX = 1200;
export const DISPLAY_NAME_MAX = 40;
export const LIST_MAX_ITEMS = 20;
export const LIST_ITEM_MAX = 60;

/* ---------- names, role, city: one reading of the profile ---------- */

/** The name as the public page shows it (surname-hide rule included): api/publicName.ts, review S6. */
export const profileName = (p: Pick<MyDancerEdit, 'display_name' | 'first_name' | 'surname' | 'hide_surname_publicly'>): string =>
  ownPublicName(p);

/** "Leader \u00B7 London". Either part may be missing; both missing says so in words. */
export const roleCityLine = (p: Pick<MyDancerEdit, 'dance_role' | 'city_name'>): string => {
  const parts = [roleLabel(p.dance_role), p.city_name?.trim() || null].filter((x): x is string => Boolean(x));
  return parts.length > 0 ? parts.join(' \u00B7 ') : 'Your role and city are not set yet';
};

/* ---------- the next step: copy + where the button goes (words: api/nextStep.ts) ---------- */

export type NextStepTarget = { path: string; focus: EditFocus | null };

export const editHref = (focus: EditFocus | null): string => (focus ? `${EDIT_PATH}?focus=${focus}` : EDIT_PATH);

export type MeAction = { label: string; href: string; isEdit: boolean };

/** The ONE main button: the next missing step, or "Edit my profile" at 100. */
export const mainAction = (p: NextStepProfile): MeAction => {
  const s = nextStepFor(p);
  if (!s) return { label: 'Edit my profile', href: EDIT_PATH, isEdit: true };
  return { label: s.label, href: s.path === EDIT_PATH ? editHref(s.focus) : s.path, isEdit: false };
};

/** The line under the strength bar: the SAME words Home and Onboarding show (api/nextStep.ts). */
export const nextStepCopy = (p: NextStepProfile): string => nextStepLine(p);

/* ---------- parsing ---------- */

/** Free text -> list: split on commas, trim, drop empties, dedupe (case-insensitive, first spelling wins). */
export const parseLanguages = (text: string): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(',')) {
    const item = raw.trim();
    const key = item.toLowerCase();
    if (item === '' || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
};

export const languagesToText = (languages: string[]): string => languages.join(', ');

/** Add one chip: trimmed, non-empty, not a duplicate, within the caps. Returns the list unchanged otherwise. */
export const addChip = (list: string[], raw: string): string[] => {
  const item = raw.trim().slice(0, LIST_ITEM_MAX);
  if (item === '' || list.length >= LIST_MAX_ITEMS) return list;
  if (list.some((x) => x.toLowerCase() === item.toLowerCase())) return list;
  return [...list, item];
};

/* ---------- dated achievements (dancer fields S5c part 1, behind achievementYearsFlag) ---------- */

/** The server's own limits (save_my_dancer_profile_v2, admin#2724). */
export const ACHIEVEMENT_ROWS_MAX = 4;
export const ACHIEVEMENT_TEXT_MAX = 80;
export const ACHIEVEMENT_YEAR_MIN = 1950;

/** One row as typed: the year stays text until it is sent, so a half-typed year is never lost. */
export type AchievementRow = { text: string; year: string };

/** Options the flag decides in the app; tests pass them explicitly. */
export type AchievementOpts = { achievementYears?: boolean; nowYear?: number };
const yearsOn = (o?: AchievementOpts): boolean => o?.achievementYears ?? achievementYearsFlag.on;
const thisYear = (o?: AchievementOpts): number => o?.nowYear ?? new Date().getFullYear();

/** The rows the form starts from: the dated list, or (only when it is empty) the legacy texts with no year. */
export const achievementRowsFromProfile = (p: Pick<MyDancerEdit, 'achievements' | 'achievements_dated'>): AchievementRow[] => {
  const dated = p.achievements_dated ?? [];
  const rows = dated.map((a) => ({ text: a.text, year: a.year === null ? '' : String(a.year) }));
  // Review fix: a legacy list longer than the dated one (the old chip input had no cap, the parser keeps 4) is shown
  // in full, never cut: Save is held back with ACHIEVEMENT_ROWS_TOO_MANY until the dancer is down to 4.
  return [...rows, ...p.achievements.slice(rows.length).map((text) => ({ text, year: '' }))];
};

/** A row with nothing in it is not an achievement: it is dropped, never sent, never an error. */
const isBlankRow = (r: AchievementRow): boolean => r.text.trim() === '' && r.year.trim() === '';

/** Up to four rows; a fifth is refused (the add control is disabled with the reason). */
export const addAchievementRow = (rows: AchievementRow[]): AchievementRow[] =>
  rows.length >= ACHIEVEMENT_ROWS_MAX ? rows : [...rows, { text: '', year: '' }];

export const ACHIEVEMENT_ROWS_FULL = `You can add up to ${ACHIEVEMENT_ROWS_MAX} achievements.`;
export const achievementYearMessage = (nowYear: number): string =>
  `Use a year from ${ACHIEVEMENT_YEAR_MIN} to ${nowYear + 1}, or leave the year empty.`;
export const ACHIEVEMENT_TEXT_NEEDED = 'Write the achievement, or clear the year.';
export const ACHIEVEMENT_TEXT_LONG = `Keep each achievement to ${ACHIEVEMENT_TEXT_MAX} characters.`;
export const ACHIEVEMENT_ROWS_INVALID = 'Fix the achievement marked below, then save.';
export const ACHIEVEMENT_ROWS_TOO_MANY = `You can keep up to ${ACHIEVEMENT_ROWS_MAX} achievements. Remove one to save.`;

/** Client mirror of the server rule, per row (same index as `rows`); null = fine. */
export const achievementRowErrors = (rows: AchievementRow[], nowYear: number = new Date().getFullYear()): (string | null)[] =>
  rows.map((r) => {
    if (isBlankRow(r)) return null;
    const y = r.year.trim();
    if (y !== '' && (!/^\d{4}$/.test(y) || Number(y) < ACHIEVEMENT_YEAR_MIN || Number(y) > nowYear + 1)) return achievementYearMessage(nowYear);
    if (r.text.trim() === '') return ACHIEVEMENT_TEXT_NEEDED;
    if (r.text.trim().length > ACHIEVEMENT_TEXT_MAX) return ACHIEVEMENT_TEXT_LONG;
    return null;
  });

/** The rows as the server stores them: blank rows dropped, texts trimmed, an empty year = null. */
export const datedFromRows = (rows: AchievementRow[]): DatedAchievement[] =>
  rows.filter((r) => !isBlankRow(r)).map((r) => ({ text: r.text.trim(), year: r.year.trim() === '' ? null : Number(r.year.trim()) }));

/** The server's DETAIL (0-based index into the SENT list) -> the row on screen, or null. */
export const rowForSentIndex = (rows: AchievementRow[], detail: string | null): number | null => {
  if (detail === null || !/^\d+$/.test(detail.trim())) return null;
  let sent = -1;
  for (let i = 0; i < rows.length; i += 1) {
    if (isBlankRow(rows[i])) continue;
    sent += 1;
    if (sent === Number(detail.trim())) return i;
  }
  return null;
};

const sameDated = (a: DatedAchievement[], b: DatedAchievement[]): boolean =>
  a.length === b.length && a.every((x, i) => x.text === b[i].text && x.year === b[i].year);

/* ---------- field rules (client mirror of the server's codes) ---------- */

/** Same rule as the server's bio_has_link: http://, https://, www., or a .tld/ pattern. */
export const BIO_LINK_RE = /https?:\/\/|www\.|\.[a-z]{2,}\//i;
const HANDLE_RE = /^@?[A-Za-z0-9._]{1,50}$/;
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u001f\u007f]/;

export type FormFieldId =
  | 'display_name'
  | 'first_name'
  | 'surname'
  | 'based_city_id'
  | 'dance_role'
  | 'nationality'
  | 'languages'
  | 'dance_started_year'
  | 'favorite_styles'
  | 'favorite_songs'
  | 'achievements'
  | 'bio'
  | 'instagram'
  | 'facebook'
  | 'website_url'
  | 'whatsapp'
  | 'avatar_url';

export type EditDraft = {
  display_name: string;
  first_name: string;
  surname: string;
  based_city_id: string;
  dance_role: DanceRole | null;
  nationality: string;
  languages: string;
  dance_started_year: number | null;
  favorite_styles: string[];
  favorite_songs: string[];
  achievements: string[];
  /** The dated rows (used only while achievementYearsFlag is on). */
  achievementsDated: AchievementRow[];
  bio: string;
  instagram: string;
  facebook: string;
  website_url: string;
  whatsapp: string;
  show_whatsapp_publicly: boolean;
  /** Going P2: "Show my photo when I'm going" (default OFF). Sent only while the going switch is on and it changed. */
  show_going_photo: boolean;
};

export const draftFromProfile = (p: MyDancerEdit): EditDraft => ({
  display_name: p.display_name ?? '',
  first_name: p.first_name ?? '',
  surname: p.surname ?? '',
  based_city_id: p.based_city_id ?? '',
  dance_role: p.dance_role,
  nationality: p.nationality ?? '',
  languages: languagesToText(p.languages),
  dance_started_year: p.dance_started_year,
  favorite_styles: [...p.favorite_styles],
  favorite_songs: [...p.favorite_songs],
  achievements: [...p.achievements],
  achievementsDated: achievementRowsFromProfile(p),
  bio: p.bio ?? '',
  instagram: p.instagram ?? '',
  facebook: p.facebook ?? '',
  website_url: p.website_url ?? '',
  whatsapp: p.whatsapp ?? '',
  show_whatsapp_publicly: p.show_whatsapp_publicly,
  show_going_photo: p.show_going_photo,
});

export type FieldMessages = Partial<Record<FormFieldId, string>>;

/** Every field rule the server applies, on every field, changed or not. */
const ruleFindings = (d: EditDraft, p: Pick<MyDancerEdit, 'other_roles' | 'first_name' | 'based_city_id'>): FieldMessages => {
  const e: Partial<Record<FormFieldId, string>> = {};
  const dn = d.display_name.trim();
  if (dn !== '' && (dn.length > DISPLAY_NAME_MAX || /http|:\/\/|@/i.test(dn) || CONTROL_RE.test(dn))) {
    e.display_name = `Display name must be 1 to ${DISPLAY_NAME_MAX} characters, with no links or @.`;
  }
  // Replace-only: once saved, the input refuses empty (with the reason) instead of sending a clear.
  // A field that was never filled is not an error: an untouched form is simply untouched.
  if (d.first_name.trim() === '' && (p.first_name ?? '').trim() !== '') e.first_name = copyFor('first_name_required');
  if (d.based_city_id.trim() === '' && (p.based_city_id ?? '').trim() !== '') e.based_city_id = copyFor('city_required');
  const bioLen = d.bio.length;
  if (bioLen > BIO_MAX) e.bio = `Your bio can be up to ${BIO_MAX} characters. Remove ${bioLen - BIO_MAX} to save.`;
  else if (BIO_LINK_RE.test(d.bio)) e.bio = copyFor('bio_has_link');
  // Instagram: the ONE stored rule (lib/instagramHandle, the server's own by fixture). Facebook keeps the handle rule.
  const ig = checkInstagramField(d.instagram);
  if ('error' in ig) e.instagram = ig.error;
  const fb = d.facebook.trim();
  if (fb !== '' && !HANDLE_RE.test(fb)) e.facebook = copyFor('invalid_handle', 'facebook');
  const url = d.website_url.trim();
  if (url !== '' && !/^https?:\/\/\S+$/i.test(url)) e.website_url = copyFor('invalid_url', 'website_url');
  // WhatsApp: the ONE stored phone rule (E.164, lib/phoneRules). An untouched legacy number only gets a hint.
  if (p.other_roles.length > 0 && !normalizePhoneE164(d.whatsapp).ok) e.whatsapp = copyFor('invalid_phone', 'whatsapp');
  return e;
};

/**
 * Real-data fix F2: the server validates only the delta, so the client gates only
 * the fields in the delta. A stored value that fails a rule but was not touched is
 * not an error (prod 2026-10-15: 4 websites with no scheme, 3 handles): it gets a
 * calm hint (storedValueHints) and never blocks a save of the other fields.
 */
export const validateDraft = (d: EditDraft, p: MyDancerEdit, opts?: AchievementOpts): FieldMessages => {
  // Move FIRST (instagram-refusal r2, N1): the rules see the draft as it will be saved.
  const changed = buildDelta(p, d, opts);
  const out = Object.fromEntries(Object.entries(ruleFindings(withInstagramMoved(p, d), p)).filter(([k]) => k in changed)) as FieldMessages;
  if (websiteInstagramMove(p, d).kind === 'conflict') out.website_url = INSTAGRAM_IN_WEBSITE;
  // Dated rows: the per-row words show under each row; this key only holds Save back (with its reason).
  if (yearsOn(opts) && 'achievements_dated' in changed) {
    if (datedFromRows(d.achievementsDated).length > ACHIEVEMENT_ROWS_MAX) out.achievements = ACHIEVEMENT_ROWS_TOO_MANY;
    else if (achievementRowErrors(d.achievementsDated, thisYear(opts)).some((x) => x !== null)) out.achievements = ACHIEVEMENT_ROWS_INVALID;
  }
  return out;
};

/* ---------- an Instagram link typed into Website (owner decision 2, instagram-refusal r2) ---------- */

/** Owner wording: an Instagram profile link in Website while the Instagram box holds a DIFFERENT name. */
export const INSTAGRAM_IN_WEBSITE =
  'This looks like an Instagram link. Your Instagram is already set, so remove it here or replace your Instagram.';
/** What the Website box says before Save when the link will move, or just be cleared. */
export const INSTAGRAM_MOVE_NOTE = 'This is an Instagram link, so saving puts it in your Instagram instead.';
// Says nothing about Save: when Website was already empty there is nothing to save, and Save says so itself.
export const INSTAGRAM_SAME_NOTE = 'Your Instagram is already this name, so it is not kept here.';

export type WebsiteInstagramMove = { kind: 'none' } | { kind: 'move'; handle: string } | { kind: 'clear' } | { kind: 'conflict' };

/** The name the Instagram box holds, normalised; a legacy value the field refuses is still cut down to compare. */
const instagramBoxHandle = (typed: string): string | null => {
  const ig = checkInstagramField(typed);
  return 'handle' in ig ? ig.handle : stripInstagram(typed);
};

/**
 * Does the Website box hold an instagram.com profile link the person typed? Only when
 * Website itself changed (N6: a stored link left untouched changes nothing), and only
 * a profile link by lib/instagramHandle's own rule (N1). Handles compare NORMALISED.
 */
export const websiteInstagramMove = (
  current: Pick<MyDancerEdit, 'website_url'>,
  d: Pick<EditDraft, 'website_url' | 'instagram'>,
): WebsiteInstagramMove => {
  if (sameValue(current.website_url, d.website_url)) return { kind: 'none' };
  const handle = instagramProfileLinkHandle(d.website_url);
  if (handle === null) return { kind: 'none' };
  const box = instagramBoxHandle(d.instagram);
  if (box === null) return { kind: 'move', handle };
  return box === handle ? { kind: 'clear' } : { kind: 'conflict' };
};

/** The draft as it is saved: a moved link goes to Instagram and Website clears; a same-name link just clears. */
export const withInstagramMoved = (current: MyDancerEdit, d: EditDraft): EditDraft => {
  const m = websiteInstagramMove(current, d);
  if (m.kind === 'move') return { ...d, instagram: m.handle, website_url: '' };
  if (m.kind === 'clear') return { ...d, website_url: '' };
  return d;
};

/** The calm line under Website while a move (or a clear) is waiting for Save. Not an error. */
export const instagramMoveNotes = (d: EditDraft, p: MyDancerEdit): FieldMessages => {
  const m = websiteInstagramMove(p, d);
  if (m.kind === 'move') return { website_url: INSTAGRAM_MOVE_NOTE };
  if (m.kind === 'clear') return { website_url: INSTAGRAM_SAME_NOTE };
  return {};
};

/** What to change in an untouched stored value the rules would refuse. Not an error: no alert, no aria-invalid. */
export const STORED_VALUE_HINT: FieldMessages = {
  display_name: 'Change this to a name without links or @ next time you save it.',
  bio: `Take the link out of your bio and keep it under ${BIO_MAX} characters so it can be saved again.`,
  instagram: 'Change this to your Instagram name, like @yourname, next time you save it.',
  facebook: 'Use just your handle here, for example your.handle, so this works as a link.',
  website_url: 'Add https:// at the start so this works as a link.',
  whatsapp: 'Add your country code, for example +44 7700 900123, so people can reach you.',
};

export const storedValueHints = (d: EditDraft, p: MyDancerEdit): FieldMessages => {
  const changed = buildDelta(p, d);
  const out: FieldMessages = {};
  for (const k of Object.keys(ruleFindings(withInstagramMoved(p, d), p)) as FormFieldId[]) {
    if (!(k in changed)) out[k] = STORED_VALUE_HINT[k] ?? 'This saved value needs a change before it can be saved again.';
  }
  return out;
};

const text = (v: string): string | null => (v.trim() === '' ? null : v.trim());

/**
 * Instagram is saved as the bare name (papacito.dj), but only once it is edited:
 * an untouched stored value (a legacy link or @name) stays as it is, so it is
 * never re-sent. A value the rule refuses goes as typed (validateDraft blocks it).
 */
const instagramValue = (stored: string | null, typed: string): string | null => {
  if (typed === (stored ?? '')) return stored;
  const ig = checkInstagramField(typed);
  return 'handle' in ig ? ig.handle : text(typed);
};

/** WhatsApp is stored as E.164 once edited; an untouched legacy number stays as it is. */
const phoneValue = (stored: string | null, typed: string): string | null => {
  if (typed === (stored ?? '')) return stored;
  const r = normalizePhoneE164(typed);
  return 'value' in r ? r.value : text(typed);
};

/**
 * The draft -> the keys that changed, nothing else. Built on api/delta's diffDelta
 * (the ONE client rule for "what changed"). `hide_surname_publicly` and `avatar_url`
 * are never here: the switch and the photo screen write through their own paths.
 * A pure dancer (no other_roles) can NEVER produce a whatsapp key.
 */
export const buildDelta = (current: MyDancerEdit, typed: EditDraft, opts?: AchievementOpts): DancerDelta => {
  // An Instagram profile link typed into Website goes to Instagram in the SAME save, and Website
  // is sent as null (v2 clears the column); diffDelta keeps that null as a change.
  const d = withInstagramMoved(current, typed);
  const candidate: DancerDelta = {
    display_name: text(d.display_name),
    first_name: text(d.first_name),
    surname: text(d.surname),
    based_city_id: text(d.based_city_id),
    dance_role: d.dance_role,
    nationality: text(d.nationality),
    languages: parseLanguages(d.languages),
    dance_started_year: d.dance_started_year,
    favorite_styles: d.favorite_styles,
    favorite_songs: d.favorite_songs,
    achievements: d.achievements,
    bio: text(d.bio),
    instagram: instagramValue(current.instagram, d.instagram),
    facebook: text(d.facebook),
    website_url: text(d.website_url),
  };
  if (current.other_roles.length > 0) {
    candidate.whatsapp = phoneValue(current.whatsapp, d.whatsapp);
    candidate.show_whatsapp_publicly = d.show_whatsapp_publicly;
  }
  // Every going surface sits behind the going switch: while it is off this key is never sent.
  // diffDelta drops it when untouched (absent = unchanged in save_my_dancer_profile_v2).
  if (GOING_CHECKIN_ENABLED) candidate.show_going_photo = d.show_going_photo;
  if (!yearsOn(opts)) return diffDelta(current, candidate);
  // Switch on: the dated list replaces the legacy key (never both; the server sets the text[] from it).
  // Compared with the rows the form STARTED from (legacy seed included), so an untouched form sends nothing.
  delete candidate.achievements;
  const out = diffDelta(current, candidate);
  const next = datedFromRows(d.achievementsDated);
  if (!sameDated(next, datedFromRows(achievementRowsFromProfile(current)))) out.achievements_dated = next;
  return out;
};

/** Why Save is off, or null when it can be pressed. Visible text, one mapping. */
export const SAVE_REASON_UNTOUCHED = 'Nothing has changed yet. Edit a field above to save.';
export const SAVE_REASON_INVALID = 'Fix the fields marked above, then save.';

export const saveDisabledReason = (delta: DancerDelta, errors: Partial<Record<FormFieldId, string>>, saving: boolean): string | null => {
  if (saving) return 'Saving your changes\u2026';
  if (Object.keys(errors).length > 0) return SAVE_REASON_INVALID;
  if (Object.keys(delta).length === 0) return SAVE_REASON_UNTOUCHED;
  return null;
};

/** The delta key -> the form field that shows its server error. */
export const fieldForKey = (key: SaveKey): FormFieldId | null =>
  key === 'hide_surname_publicly' || key === 'show_whatsapp_publicly' || key === 'show_going_photo'
    ? null
    : key === 'achievements_dated'
      ? 'achievements'
      : (key as FormFieldId);
