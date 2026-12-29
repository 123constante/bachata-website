// The questions after the first four: their words, their lists, and what each one saves.
import { loadCountries } from '@/constants/countries';
import { safeExternalHref } from '@/lib/url';
import { PARTNER_KINDS_V3, PARTNER_ROLES_V3, PARTNER_YEARS_V3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { loadLanguageNames } from '@/modules/raffle-win/profile/LanguagesStep';
import { STYLE_OPTIONS, YEAR_BANDS, yearForBand } from '@/modules/raffle-win/profile/extraFields';
import type { Choice, ChoiceGroup, MoreQuestionsProps } from './MoreQuestions';
import type { MoreKey } from './profileFinishApi';
import { MUST_TITLE } from './questionOrder';

const COMMON_COUNTRIES = ['GB', 'ES', 'IT', 'FR', 'PL', 'PT', 'BR', 'CO'];
const COMMON_LANGUAGES = ['English', 'Spanish', 'Portuguese', 'French', 'Italian', 'Polish'];
export const NOT_DANCING = 'none';

type Words = Pick<MoreQuestionsProps, 'title' | 'lead' | 'reason' | 'kind' | 'search' | 'input'>;
export const WORDS: Record<MoreKey, Words> = {
  nationality: { kind: 'list', title: MUST_TITLE.nationality, lead: 'Pick one country. Type to search.', reason: 'Pick a country to continue.', search: 'Search countries' },
  start_year: { kind: 'list', title: MUST_TITLE.start_year, lead: 'A rough answer is fine.', reason: 'Pick one to continue.' },
  partner: { kind: 'list', title: MUST_TITLE.partner, lead: 'Only shown on your profile if you say yes.', reason: 'Answer to continue.' },
  whatsapp: { kind: 'text', title: MUST_TITLE.whatsapp, lead: 'So students and partners can reach you.', reason: 'Enter your number to continue.', input: { type: 'tel', placeholder: '+44 7700 900123', autoComplete: 'tel' } },
  languages: { kind: 'list', title: 'Which languages do you speak?', lead: 'Pick every one that applies.', reason: '', search: 'Search languages' },
  styles: { kind: 'chips', title: 'Which styles do you dance?', lead: 'Pick as many as you like.', reason: '' },
  bio: { kind: 'long', title: 'Say a little about you', lead: 'Others see this on your profile.', reason: '', input: { placeholder: 'One or two lines' } },
  instagram: { kind: 'text', title: 'What is your Instagram?', lead: 'So dancers can follow you.', reason: '', input: { placeholder: '@yourname' } },
  surname: { kind: 'text', title: 'What is your surname?', lead: 'You can hide it from other dancers.', reason: '', input: { placeholder: 'Surname', autoComplete: 'family-name' } },
  phone: { kind: 'text', title: 'What is your phone number?', lead: 'Private. Other dancers never see it.', reason: '', input: { type: 'tel', placeholder: '+44 7700 900123', autoComplete: 'tel' } },
  display: { kind: 'text', title: 'What name goes on your page?', lead: 'Your dancer name or nickname.', reason: '', input: { placeholder: 'Display name' } },
  songs: { kind: 'lines', title: 'Your favourite songs?', lead: 'Add as many as you like.', reason: '', input: { placeholder: 'Add a song' } },
  achievements: { kind: 'lines', title: 'Any achievements?', lead: 'Competitions, shows, courses.', reason: '', input: { placeholder: 'Add an achievement' } },
  facebook: { kind: 'text', title: 'What is your Facebook?', lead: 'Shown on your page.', reason: '', input: { placeholder: 'your.handle' } },
  // Not type "url": the browser would refuse "mysite.com" before we can add https:// to it.
  website: { kind: 'text', title: 'Do you have a website?', lead: 'Shown on your page.', reason: '', input: { placeholder: 'https://' } },
};

/** The name each question is counted under (lib/trackAuthStep). */
export const COUNT_NAME = {
  nationality: 'q_nationality', start_year: 'q_year', partner: 'q_partner', whatsapp: 'q_whatsapp', languages: 'q_languages',
  styles: 'q_styles', bio: 'q_bio', instagram: 'q_instagram', surname: 'q_surname', phone: 'q_phone', display: 'q_display',
  songs: 'q_songs', achievements: 'q_achievements', facebook: 'q_facebook', website: 'q_website',
} as const satisfies Record<MoreKey, string>;

const same = (names: readonly string[]): Choice[] => names.map((n) => ({ id: n, name: n }));
const commonFirst = (all: readonly Choice[], common: readonly string[]): Choice[] =>
  [...common.flatMap((id) => all.filter((o) => o.id === id)), ...all.filter((o) => !common.includes(o.id))];

export const YEAR_OPTIONS: readonly Choice[] = [
  ...YEAR_BANDS.map((b) => ({ id: b.id, name: b.label })),
  { id: NOT_DANCING, name: 'I don\u2019t dance yet' },
];

/** The lists that are there at once. Nationality and languages are loaded (loadOptions). */
export const FIXED_OPTIONS: Partial<Record<MoreKey, readonly Choice[]>> = {
  start_year: YEAR_OPTIONS,
  partner: [{ id: 'yes', name: 'Yes' }, { id: 'no', name: 'No' }],
  styles: same(STYLE_OPTIONS),
};
export const isLoaded = (key: MoreKey): boolean => key === 'nationality' || key === 'languages';

export async function loadOptions(key: MoreKey): Promise<readonly Choice[]> {
  if (key === 'nationality') return commonFirst((await loadCountries()).map((c) => ({ id: c.code, name: c.name })), COMMON_COUNTRIES);
  return commonFirst(same(await loadLanguageNames()), COMMON_LANGUAGES);
}

/** What opens after "Yes" on the partner question: the dancer app's own lists. */
export const PARTNER_GROUPS: readonly ChoiceGroup[] = [
  { key: 'kinds', label: 'What for? Pick any.', options: PARTNER_KINDS_V3.map((k) => ({ id: k.value, name: k.label })) },
  { key: 'role', label: 'Their role', options: PARTNER_ROLES_V3.map((r) => ({ id: r.value, name: r.label })) },
  { key: 'years', label: 'Years dancing', options: PARTNER_YEARS_V3.map((y) => ({ id: y.id, name: y.label })) },
];

export const yearPayload = (id: string): Record<string, unknown> =>
  id === NOT_DANCING ? { not_dancing_yet: true } : { dance_started_year: /^\d{4}$/.test(id) ? Number(id) : yearForBand(id) };

export type Typed = {
  picks: Partial<Record<MoreKey, readonly string[]>>;
  texts: Partial<Record<MoreKey, string>>;
  partner: Record<string, readonly string[]>;
  showWhatsApp: boolean;
};

/** A Facebook name or link as a link on facebook.com, never on another site. Null = not one. */
const facebookLink = (raw: string): string | null => {
  const t = raw.trim();
  const link = /[/:]/.test(t) ? safeExternalHref(t) : undefined;
  if (link) return /^https?:\/\/((www|m)\.)?(facebook|fb)\.com\/[^\s]+$/i.test(link) ? link : null;
  return /^@?[a-z0-9.]{1,80}$/i.test(t) ? `https://www.facebook.com/${t.replace(/^@/, '')}` : null;
};

/** What one question saves: its own keys only. Throws the server's own code for a link that is not safe to open. */
export function payloadFor(key: MoreKey, a: Typed): Record<string, unknown> {
  const picks = a.picks[key] ?? [];
  const text = (a.texts[key] ?? '').trim();
  switch (key) {
    case 'nationality': return { nationality: picks[0] };
    case 'start_year': return yearPayload(picks[0]);
    case 'partner': {
      if (picks[0] !== 'yes') return { looking_for_partner: false };
      const years = PARTNER_YEARS_V3.find((y) => y.id === a.partner.years?.[0]);
      return {
        looking_for_partner: true, partner_practice_goals: a.partner.kinds ?? [], partner_search_role: a.partner.role?.[0] ?? null,
        partner_years_min: years?.min ?? null, partner_years_max: years?.max ?? null,
        ...(a.partner.details?.[0] ? { partner_details: a.partner.details[0] } : {}),
      };
    }
    case 'whatsapp': return { whatsapp: text, show_whatsapp_publicly: a.showWhatsApp };
    case 'languages': return { languages: picks };
    case 'styles': return { dance_styles: picks };
    case 'songs': return { favorite_songs: picks };
    case 'achievements': return { achievements: picks };
    case 'display': return { display_name: text };
    case 'facebook': {
      const facebook = facebookLink(text);
      if (!facebook) throw new Error('invalid_handle');
      return { facebook };
    }
    case 'website': {
      const website = safeExternalHref(text);
      if (!website) throw new Error('invalid_url');
      return { website_url: website };
    }
    default: return { [key]: text };
  }
}
