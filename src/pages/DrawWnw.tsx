import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { loadCountries, type Country } from '@/constants/countries';
import { LANGUAGES } from '@/modules/dancer-app/screens/edit/languages';
import { PARTNER_KINDS_V3, PARTNER_ROLES_V3, PARTNER_YEARS_V3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { STYLE_OPTIONS, YEAR_BANDS } from '@/modules/raffle-win/profile/extraFields';
import { MoreQuestions, type Choice, type MoreQuestionsProps } from '@/modules/setup-profile/MoreQuestions';
import { GoingProfilePrompt } from '@/modules/event-page/bento/blocks/GoingProfilePrompt';
import { GOING_COPY, unfinishedWords } from '@/modules/going/goingCopy';
import { WinnerExtraStep, type WinnerQuestion } from '@/modules/raffle-win/profile/WinnerExtraStep';
import StopEmailsView from '@/pages/StopEmailsView';

const WINNER: readonly WinnerQuestion[] = ['surname', 'instagram', 'phone', 'styles', 'bio'];

// DRAWING ONLY (who needs what): made-up data, never saves, removed before the build.
// Must-answer screens after the four (photo, first name, city, lead/follow are the live ones).
const MUSTS = ['nationality', 'year', 'partner'] as const;
// Everything else, asked right after sign-up, each with "Not now".
const EXTRAS = ['languages', 'styles', 'bio', 'instagram', 'surname', 'phone', 'display', 'songs', 'achievements', 'facebook', 'website'] as const;
type Step = (typeof MUSTS)[number] | 'whatsapp' | (typeof EXTRAS)[number];

const COMMON_COUNTRIES = ['GB', 'ES', 'IT', 'FR', 'PL', 'PT', 'BR', 'CO'];
const COMMON_LANGUAGES = ['English', 'Spanish', 'Portuguese', 'French', 'Italian', 'Polish'];
const commonFirst = (all: ReadonlyArray<{ id: string; name: string }>, common: readonly string[]) =>
  [...common.flatMap((id) => all.filter((o) => o.id === id)), ...all.filter((o) => !common.includes(o.id))];

type Words = Pick<MoreQuestionsProps, 'title' | 'lead' | 'reason' | 'kind' | 'search' | 'input'>;
const PICK_ONE = 'Pick one to continue.';
const WORDS: Record<Step, Words> = {
  nationality: { kind: 'list', title: 'Where are your roots?', lead: 'Pick one country. Type to search.', reason: 'Pick a country to continue.', search: 'Search countries' },
  year: { kind: 'list', title: 'How long have you been dancing?', lead: 'A rough answer is fine.', reason: PICK_ONE },
  partner: { kind: 'list', title: 'Looking for a dance partner?', lead: 'Only shown on your profile if you say yes.', reason: 'Answer to continue.' },
  whatsapp: { kind: 'text', title: 'What is your WhatsApp?', lead: 'So students and partners can reach you.', reason: 'Enter your number to continue.', input: { type: 'tel', placeholder: '+44 7700 900123', autoComplete: 'tel' } },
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
  website: { kind: 'text', title: 'Do you have a website?', lead: 'Shown on your page.', reason: '', input: { type: 'url', placeholder: 'https://' } },
};

const same = (names: readonly string[]): Choice[] => names.map((n) => ({ id: n, name: n }));
const toggleIn = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export default function DrawWnw() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const s = params.get('s');
  // ?org=1 = a teacher, DJ or organiser: one more must (WhatsApp).
  const org = params.get('org') === '1';
  const musts: readonly Step[] = org ? [...MUSTS, 'whatsapp'] : MUSTS;
  const order: readonly Step[] = [...musts, ...EXTRAS];
  const question: Step = order.find((q) => q === s) ?? 'nationality';
  const [countries, setCountries] = useState<Country[]>([]);
  const [picked, setPicked] = useState<Partial<Record<Step, string[]>>>({});
  const [texts, setTexts] = useState<Partial<Record<Step, string>>>({});
  const [partnerMore, setPartnerMore] = useState<Record<string, string[]>>({});
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [blockedOpen, setBlockedOpen] = useState(true);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [danceStyles, setDanceStyles] = useState<string[]>([]);
  const [noInstagram, setNoInstagram] = useState(false);
  const [stopped, setStopped] = useState(false);
  useEffect(() => { void loadCountries().then(setCountries); }, []);

  // Screen 2: the real "I'm going" pop-up, asking only for what is missing; header and tabs stay around it.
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
          words={unfinishedWords('nationality, start year and partner answer')}
          button={GOING_COPY.finishLink}
          to="/draw/who-needs-what?s=nationality"
        />
      </main>
    );
  }
  // Screen 3: the raffle winner's five extra questions, all required; header and footer stay around them.
  const winnerAt = WINNER.indexOf(params.get('w') as WinnerQuestion);
  if (winnerAt >= 0) {
    const q = WINNER[winnerAt];
    const to = (i: number) => navigate(`/draw/who-needs-what?w=${WINNER[i]}`);
    return (
      <WinnerExtraStep
        question={q}
        chrome={{ index: winnerAt, total: WINNER.length, intro: 'Nearly there. A winner fills in every detail.', night: { date: 'Fri 8 Jan', title: 'Friday Bachata Social' }, onBack: () => to(winnerAt - 1), onBackToPick: () => navigate(-1) }}
        text={typed[q] ?? ''}
        onText={(v) => setTyped((p) => ({ ...p, [q]: v }))}
        styles={danceStyles}
        onToggleStyle={(x) => setDanceStyles((p) => toggleIn(p, x))}
        noInstagram={noInstagram}
        onNoInstagram={setNoInstagram}
        onContinue={() => { if (winnerAt + 1 < WINNER.length) to(winnerAt + 1); }}
      />
    );
  }
  // Screen 4: the reminder email as it arrives (nothing is sent) and the page its stop link opens.
  if (s === 'stop') return <StopEmailsView done={stopped} onStop={() => setStopped(true)} />;
  if (s === 'email') {
    return (
      <main className="min-h-[100dvh] bg-white px-4 py-5 text-[#111]" style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 15, lineHeight: 1.4 }}>
        <p className="m-0 text-[13px] text-[#555]">From: Bachata Calendar</p>
        <h1 className="mb-4 mt-1 border-b border-[#ddd] pb-3 text-[18px] font-bold">Finish your dancer profile</h1>
        <p className="mb-4 mt-0">Hi Sam, your dancer profile still needs your photo, nationality and start year. It takes about a minute. Then you can say you&rsquo;re going to nights.</p>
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

  const at = order.indexOf(question);
  const go = (i: number) => { if (i < order.length) navigate(`/draw/who-needs-what?s=${order[i]}${org ? '&org=1' : ''}`); };
  const must = at < musts.length;
  const words = WORDS[question];
  const options = question === 'nationality'
    ? commonFirst(countries.map((c) => ({ id: c.code, name: c.name })), COMMON_COUNTRIES)
    : question === 'languages'
      ? commonFirst(same(LANGUAGES), COMMON_LANGUAGES)
      : question === 'year'
        ? [...YEAR_BANDS.map((b) => ({ id: b.id, name: b.label })), { id: 'none', name: 'I don’t dance yet' }]
        : question === 'partner'
          ? [{ id: 'yes', name: 'Yes' }, { id: 'no', name: 'No' }]
          : question === 'styles' ? same(STYLE_OPTIONS) : [];
  const many = question === 'languages' || question === 'styles' || words.kind === 'lines';
  const groups = question === 'partner' && picked.partner?.[0] === 'yes'
    ? [
      { key: 'kinds', label: 'What for? Pick any.', options: PARTNER_KINDS_V3.map((k) => ({ id: k.value, name: k.label })) },
      { key: 'role', label: 'Their role', options: PARTNER_ROLES_V3.map((r) => ({ id: r.value, name: r.label })) },
      { key: 'years', label: 'Years dancing', options: PARTNER_YEARS_V3.map((y) => ({ id: y.id, name: y.label })) },
    ]
    : [];

  return (
    <MoreQuestions
      key={question}
      step={question}
      {...words}
      lead={must ? words.lead : `${words.lead} You can skip this.`}
      count={must ? `${5 + at} of ${4 + musts.length}` : `Extra ${at - musts.length + 1} of ${EXTRAS.length}`}
      options={options}
      picked={picked[question]}
      onPick={(id) => setPicked((p) => ({ ...p, [question]: many ? toggleIn(p[question] ?? [], id) : [id] }))}
      groups={groups}
      groupPicked={partnerMore}
      onGroupPick={(key, id) => setPartnerMore((p) => ({ ...p, [key]: key === 'kinds' ? toggleIn(p.kinds ?? [], id) : [id] }))}
      text={texts[question]}
      onText={(v) => setTexts((p) => ({ ...p, [question]: v }))}
      toggle={question === 'whatsapp' ? { label: 'Show my WhatsApp on my page', on: showWhatsApp, onToggle: () => setShowWhatsApp((v) => !v) } : undefined}
      onBack={() => navigate(-1)}
      onContinue={() => go(at + 1)}
      onSkip={must ? undefined : () => go(at + 1)}
    />
  );
}
