// The lists behind the new profile questions: common countries and languages first, then the full list.
import { loadCountries } from '@/constants/countries';
import { loadLanguageNames } from '@/modules/raffle-win/profile/LanguagesStep';
import { YEAR_BANDS, yearForBand } from '@/modules/raffle-win/profile/extraFields';
import type { MoreKey } from './profileFinishApi';

export type Option = { id: string; name: string };

const COMMON_COUNTRIES = ['GB', 'ES', 'IT', 'FR', 'PL', 'PT', 'BR', 'CO'];
const COMMON_LANGUAGES = ['English', 'Spanish', 'Portuguese', 'French', 'Italian', 'Polish'];
const NOT_DANCING = 'none';

const commonFirst = (all: readonly Option[], common: readonly string[]): Option[] =>
  [...common.flatMap((id) => all.filter((o) => o.id === id)), ...all.filter((o) => !common.includes(o.id))];

export const YEAR_OPTIONS: readonly Option[] = [
  ...YEAR_BANDS.map((b) => ({ id: b.id, name: b.label })),
  { id: NOT_DANCING, name: 'I don\u2019t dance yet' },
];

export async function loadOptions(question: MoreKey): Promise<readonly Option[]> {
  if (question === 'start_year') return YEAR_OPTIONS;
  if (question === 'nationality') {
    return commonFirst((await loadCountries()).map((c) => ({ id: c.code, name: c.name })), COMMON_COUNTRIES);
  }
  return commonFirst((await loadLanguageNames()).map((n) => ({ id: n, name: n })), COMMON_LANGUAGES);
}

export const yearPayload = (id: string): Record<string, unknown> =>
  id === NOT_DANCING ? { not_dancing_yet: true } : { dance_started_year: yearForBand(id) };
