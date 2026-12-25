import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { loadCountries, type Country } from '@/constants/countries';
import { LANGUAGES } from '@/modules/dancer-app/screens/edit/languages';
import { YEAR_BANDS } from '@/modules/raffle-win/profile/extraFields';
import { MoreQuestions, type MoreQuestion } from '@/modules/setup-profile/MoreQuestions';
import { GoingProfilePrompt } from '@/modules/event-page/bento/blocks/GoingProfilePrompt';
import { GOING_COPY, unfinishedWords } from '@/modules/going/goingCopy';
import { WinnerExtraStep, type WinnerQuestion } from '@/modules/raffle-win/profile/WinnerExtraStep';

import StopEmailsView from '@/pages/StopEmailsView';

const WINNER: readonly WinnerQuestion[] = ['surname', 'instagram', 'phone', 'styles', 'bio'];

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
  // Screen 2: the real "I'm going" pop-up, asking only for what is missing; header and tabs stay around it.
  const [blockedOpen, setBlockedOpen] = useState(true);
  if (s === 'blocked') {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-6">
        <p className="text-[13px] text-muted-foreground">Friday 8 January &middot; 8pm &middot; London</p>
        <h1 className="mb-4 text-[24px] font-bold text-foreground">Friday Bachata Social</h1>
        <button type="button" onClick={() => setBlockedOpen(true)} className="flex h-[48px] w-full items-center justify-center rounded-full bg-primary text-[14px] font-bold text-black">
          {GOING_COPY.go}
        </button>
        <GoingProfilePrompt
          open={blockedOpen}
          onOpenChange={setBlockedOpen}
          title={GOING_COPY.signInTitle}
          words={unfinishedWords('nationality, languages and start year')}
          button={GOING_COPY.finishLink}
          to="/draw/who-needs-what?s=nationality"
        />
      </main>
    );
  }
  // Screen 3: the raffle winner's five extra questions, all required; header and footer stay around them.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [danceStyles, setDanceStyles] = useState<string[]>([]);
  const [noInstagram, setNoInstagram] = useState(false);
  const winnerAt = WINNER.indexOf(s as WinnerQuestion);
  if (winnerAt >= 0) {
    const q = WINNER[winnerAt];
    const to = (i: number) => navigate(`/draw/who-needs-what?s=${WINNER[i]}`);
    return (
      <WinnerExtraStep
        question={q}
        chrome={{ index: winnerAt, total: WINNER.length, intro: 'Nearly there. A winner fills in every detail.', night: { date: 'Fri 8 Jan', title: 'Friday Bachata Social' }, onBack: () => to(winnerAt - 1), onBackToPick: () => navigate(-1) }}
        text={typed[q] ?? ''}
        onText={(v) => setTyped((p) => ({ ...p, [q]: v }))}
        styles={danceStyles}
        onToggleStyle={(x) => setDanceStyles((p) => (p.includes(x) ? p.filter((y) => y !== x) : [...p, x]))}
        noInstagram={noInstagram}
        onNoInstagram={setNoInstagram}
        onContinue={() => { if (winnerAt + 1 < WINNER.length) to(winnerAt + 1); }}
      />
    );
  }
  // Screen 4: the reminder email as it arrives (nothing is sent) and the page its stop link opens.
  const [stopped, setStopped] = useState(false);
  if (s === 'stop') return <StopEmailsView done={stopped} onStop={() => setStopped(true)} />;
  if (s === 'email') {
    return (
      <main className="min-h-[100dvh] bg-white px-4 py-5 text-[#111]" style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, lineHeight: 1.4 }}>
        <p className="m-0 text-[13px] text-[#555]">From: Bachata Calendar</p>
        <h1 className="mb-4 mt-1 border-b border-[#ddd] pb-3 text-[18px] font-bold">Finish your dancer profile</h1>
        <p className="mb-4 mt-0">Hi Sam, your dancer profile still needs your photo, nationality and languages. It takes about a minute. Then you can say you&rsquo;re going to nights.</p>
        <p className="mb-5 mt-0">
          <button type="button" onClick={() => navigate('/draw/who-needs-what?s=nationality')} className="rounded-[6px] bg-[#111] px-5 py-3 font-bold text-white">Finish my profile</button>
        </p>
        <p className="m-0 text-[13px] text-[#555]">
          We sent this once, about your Bachata Calendar profile.{' '}
          <button type="button" onClick={() => navigate('/draw/who-needs-what?s=stop')} className="underline">Stop these emails</button>
        </p>
      </main>
    );
  }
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
