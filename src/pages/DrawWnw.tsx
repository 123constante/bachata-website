import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { loadCountries, type Country } from '@/constants/countries';
import { LANGUAGES } from '@/modules/dancer-app/screens/edit/languages';
import { YEAR_BANDS } from '@/modules/raffle-win/profile/extraFields';
import { MoreQuestions, type MoreQuestion } from '@/modules/setup-profile/MoreQuestions';

// DRAWING ONLY (who needs what): made-up data, never saves, removed before the build.
const ORDER: readonly MoreQuestion[] = ['nationality', 'languages', 'year'];

const COMMON_COUNTRIES = ['GB', 'ES', 'IT', 'FR', 'PL', 'PT', 'BR', 'CO'];
const COMMON_LANGUAGES = ['English', 'Spanish', 'Portuguese', 'French', 'Italian', 'Polish'];
const commonFirst = (all: ReadonlyArray<{ id: string; name: string }>, common: readonly string[]) =>
  [...common.flatMap((id) => all.filter((o) => o.id === id)), ...all.filter((o) => !common.includes(o.id))];

export default function DrawWnw() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const s = params.get('s');
  const question: MoreQuestion = s === 'languages' || s === 'year' ? s : 'nationality';
  const [countries, setCountries] = useState<Country[]>([]);
  const [picked, setPicked] = useState<Record<MoreQuestion, string[]>>({ nationality: [], languages: [], year: [] });
  useEffect(() => { void loadCountries().then(setCountries); }, []);

  const options = question === 'nationality'
    ? commonFirst(countries.map((c) => ({ id: c.code, name: c.name })), COMMON_COUNTRIES)
    : question === 'languages'
      ? commonFirst(LANGUAGES.map((n) => ({ id: n, name: n })), COMMON_LANGUAGES)
      : [...YEAR_BANDS.map((b) => ({ id: b.id, name: b.label })), { id: 'none', name: 'I don’t dance yet' }];
  const at = ORDER.indexOf(question);
  const go = (q: MoreQuestion) => navigate(`/draw/who-needs-what?s=${q}`);

  return (
    <MoreQuestions
      key={question}
      question={question}
      count={`${5 + at} of 7`}
      options={options}
      picked={picked[question]}
      onPick={(id) => setPicked((p) => ({ ...p, [question]: question !== 'languages' ? [id] : p.languages.includes(id) ? p.languages.filter((x) => x !== id) : [...p.languages, id] }))}
      onBack={() => navigate(-1)}
      onContinue={() => { if (at + 1 < ORDER.length) go(ORDER[at + 1]); }}
    />
  );
}
