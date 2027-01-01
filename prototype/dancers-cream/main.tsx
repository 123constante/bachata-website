// Mockup only: made-up person, no saves. The screens in ./screens are the ones that move into the app.
import './screens/cream.css';
import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { loadOptions } from '@/modules/setup-profile/moreQuestionData';
import { useCountryMark } from '@/modules/setup-profile/countryMark';
import type { Card } from './screens/parts';
import * as S from './screens/Signup';
import * as M from './screens/Me';
import face from '../teacher-way-in/face.jpg';

const NOW = 2027;
const CITIES = ['London', 'Manchester', 'Birmingham', 'Bristol', 'Leeds', 'Glasgow', 'Liverpool', 'Brighton'];
const EXTRAS: S.Extra[] = [
  { k: 'languages', kind: 'search', title: 'Which languages do you speak?', sub: 'Pick every one that applies.', slot: 'languages' },
  { k: 'styles', kind: 'chips', title: 'Which styles do you dance?', sub: 'Pick as many as you like.', slot: 'styles' },
  { k: 'bio', kind: 'area', title: 'Say a little about you', sub: 'Others see this on your profile.', ph: 'One or two lines', slot: 'bio' },
  { k: 'instagram', kind: 'text', title: 'What is your Instagram?', sub: 'So dancers can follow you.', ph: '@yourname', slot: 'instagram' },
  { k: 'surname', kind: 'text', title: 'What is your surname?', sub: 'You can hide it later in Edit my profile.', ph: 'Surname', slot: 'surname' },
  { k: 'phone', kind: 'tel', title: 'What is your phone number?', sub: 'Private. Other dancers never see it.', ph: '+44 7700 900123', slot: 'phone' },
  { k: 'display', kind: 'text', title: 'What name goes on your page?', sub: 'Your dancer name or nickname.', ph: 'Display name', slot: 'page name' },
  { k: 'songs', kind: 'adds', title: 'Your favourite songs?', sub: 'Add as many as you like.', ph: 'Add a song', slot: 'songs' },
  { k: 'wins', kind: 'adds', title: 'Any achievements?', sub: 'Competitions, shows, courses.', ph: 'Add an achievement', slot: 'achievements' },
  { k: 'facebook', kind: 'text', title: 'What is your Facebook?', sub: 'Shown on your page.', ph: 'your.handle', slot: 'facebook' },
  { k: 'web', kind: 'text', title: 'Do you have a website?', sub: 'Shown on your page.', ph: 'https://', slot: 'website' },
];
const STYLES: S.Option[] = ['Sensual', 'Dominican', 'Moderna', 'Traditional'].map((s) => ({ id: s, name: s }));

const fresh = () => ({
  name: '', city: '', cityQuery: '', role: '', photo: 'none' as S.PhotoState, tries: 0, had: false, country: '', countryQuery: '', year: '', partner: '',
  ideal: { kinds: [], role: '', years: '', line: '' } as S.Ideal, wa: '', waShown: true, text: {} as Record<string, string>, lists: {} as Record<string, string[]>, query: '',
});
type Answers = ReturnType<typeof fresh>;

const filled = (a: Answers): Record<string, boolean> => ({ name: letters(a.name) >= 3, city: !!a.city, lead: !!a.role, photo: a.photo === 'ok', country: !!a.country, year: !!a.year, partner: !!a.partner, wa: !!a.wa });
const letters = (v: string) => v.replace(/[^A-Za-zÀ-ɏ]/g, '').length;
function why(at: string, a: Answers): string {
  if (at === 'name') {
    const n = letters(a.name);
    if (!a.name.trim()) return 'Type your first name.';
    if (a.name.trim().length > 40) return `40 characters at most. Take off ${a.name.trim().length - 40}.`;
    if (/[^A-Za-zÀ-ɏ '-]/.test(a.name)) return 'Only letters count.';
    return n < 3 ? `${3 - n} more letter${3 - n > 1 ? 's' : ''}.` : '';
  }
  if (at === 'city') return a.city ? '' : 'Pick your city from the list to continue.';
  if (at === 'lead') return a.role ? '' : 'Pick Leader, Follower or Both to continue.';
  if (at === 'country') return a.country ? '' : 'Pick a country to continue.';
  if (at === 'year') return a.year ? '' : 'Pick one to continue.';
  if (at === 'partner') return a.partner ? '' : 'Pick one to continue.';
  if (at === 'wa') {
    const d = a.wa.replace(/\D/g, '');
    if (d.length < 10) return 'Enter your number to continue.';
    return /^[+\d ()-]+$/.test(a.wa) && d.length <= 15 && !/^(\d)\1+$/.test(d) ? '' : 'That WhatsApp number does not look right. Check it and try again.';
  }
  return '';
}
function bad(k: string, raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  const link = /https?:|www\.|\.(com|co|net|org)\b/i;
  if (k === 'instagram') return /^@?[A-Za-z0-9._]{1,30}$/.test(v) ? '' : 'That Instagram name does not look right. Check it and try again.';
  if (k === 'phone') return /^\+?[\d ()-]{10,18}$/.test(v) ? '' : 'That phone number does not look right. Check it and try again.';
  if (k === 'web') return /^(https?:\/\/)?[^\s:]+\.[a-z]{2,}(\/\S*)?$/i.test(v) ? '' : 'That link does not look right. Check it and try again.';
  if (k === 'bio' || k === 'pline') return link.test(v) ? 'Please take the link or web address out of your bio.' : v.length > 300 ? 'Your bio is too long. Please shorten it.' : '';
  if (k === 'display' || k === 'surname') return v.length <= 40 && !link.test(v) && !/[@<>\d]/.test(v) && /[A-Za-zÀ-ɏ]/.test(v) ? '' : 'Use up to 40 letters, with no links and no @.';
  return '';
}

const DEMOS = ['Start again', 'Next save fails', 'Photo removal fails', 'Came from an event', 'Account that needs WhatsApp', 'Come back later', 'No photo, next sign-in', 'No photo, no tries left today', 'Old photo with background', 'Page fails to load', 'Jump to Me'];

function App() {
  const [a, setA] = useState(fresh);
  const set = (p: Partial<Answers>) => setA((v) => ({ ...v, ...p }));
  const [at, setAt] = useState('name');
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState('');
  const [xi, setXi] = useState(0);
  const [problem, setProblem] = useState('');
  const [resume, setResume] = useState('name');
  const [out, setOut] = useState('');
  const [countries, setCountries] = useState<readonly S.Option[]>([]);
  const [languages, setLanguages] = useState<readonly S.Option[]>([]);
  const mark = useCountryMark(true);
  useEffect(() => { void loadOptions('nationality').then(setCountries); void loadOptions('languages').then(setLanguages); }, []);
  useEffect(() => { window.scrollTo(0, 0); setProblem(''); }, [at, xi]);

  const musts = ['name', 'city', 'lead', 'photo', 'country', 'year', 'partner', ...(flags['Account that needs WhatsApp'] ? ['wa'] : [])];
  const steps = a.partner === 'yes' ? musts.flatMap((m) => (m === 'partner' ? [m, 'ideal'] : [m])) : musts;
  const card: Card = { name: a.name, line: [a.role, a.city].filter(Boolean).join(' · '), photo: a.photo === 'ok' ? face : undefined };
  const go = (to: string) => {
    if (a.photo === 'busy' || a.photo === 'move') set({ photo: a.had ? 'ok' : 'none' });
    setFailed(''); setAt(to);
  };
  const leave = () => { setOut(flags['Came from an event'] ? 'The event you came from' : 'Home'); go('away'); };
  const to = (where: string) => { setOut(where); go('away'); };
  const failsNow = () => {
    if (!flags['Next save fails']) return false;
    setFlags((f) => ({ ...f, 'Next save fails': false })); setFailed(at === 'extra' ? `extra${xi}` : at);
    return true;
  };
  const advanceExtra = () => (xi < EXTRAS.length - 1 ? (setXi(xi + 1), setFailed('')) : leave());
  const next = () => {
    if (failsNow()) return;
    // After the last question, anything left behind is asked before "You're in".
    go(steps[steps.indexOf(at) + 1] ?? musts.find((k) => !filled(a)[k]) ?? 'youre');
  };
  const index = musts.indexOf(at === 'ideal' ? 'partner' : at);
  const step: S.Step = {
    card, onNext: next, why: why(at, a), error: failed === at,
    count: index > -1 ? `${index + 1} of ${musts.length}` : undefined,
    onBack: index > 0 ? () => (a.photo === 'move' ? set({ photo: 'ok' }) : go(steps[steps.indexOf(at) - 1])) : undefined,
  };
  const upload = () => {
    set({ photo: 'busy' });
    const fail = flags['Photo removal fails'];
    window.setTimeout(() => setA((v) => (v.photo !== 'busy' ? v : fail ? { ...v, photo: 'failed', tries: v.tries + 1 } : { ...v, photo: 'ok', had: true, tries: 0 })), 700);
  };
  const newPhoto = () => { set({ name: a.name || 'Sam', photo: 'none', had: false }); setFailed(''); setAt('photo'); };

  const demo = (k: string) => {
    if (k === 'Start again') { setA(fresh()); setXi(0); setFailed(''); setAt('name'); }
    else if (k === 'Jump to Me') go('me');
    else if (k === 'No photo, next sign-in') go('needphoto');
    else if (k === 'No photo, no tries left today') go('usedup');
    else if (k === 'Old photo with background') go('redo');
    else if (k === 'Page fails to load') { if (at !== 'broken') setResume(at); go('broken'); }
    else if (k === 'Come back later') {
      if (['youre', 'extra', 'me'].includes(at)) return leave();
      if (steps.indexOf(at) > 0) setResume(at);
      else { setResume('photo'); set({ name: a.name || 'Sam', city: a.city || 'London', role: a.role || 'Follower' }); }
      go('welcome');
    } else {
      setFlags((f) => ({ ...f, [k]: !f[k] }));
      if (at === 'wa' && k === 'Account that needs WhatsApp') go('partner');
    }
  };

  const match = (list: readonly S.Option[], q: string) => list.filter((o) => o.name.toLowerCase().includes(q.trim().toLowerCase()));
  let screen: ReactNode;
  if (at === 'name') screen = <S.NameScreen step={step} name={a.name} onName={(name) => set({ name })} />;
  else if (at === 'city') screen = <S.CityScreen step={step} query={a.cityQuery} onQuery={(cityQuery) => set({ cityQuery })} matches={CITIES.filter((c) => c.toLowerCase().includes(a.cityQuery.trim().toLowerCase())).slice(0, 5)} picked={a.city} onPick={(city) => set({ city, cityQuery: '' })} onMessage={() => to('WhatsApp, with a help message ready')} />;
  else if (at === 'lead') screen = <S.LeadScreen step={step} picked={a.role} onPick={(role) => set({ role })} />;
  else if (at === 'photo') screen = <S.PhotoScreen step={step} state={a.photo} tries={a.tries} had={a.had} onUpload={upload} onAsIs={() => set({ photo: 'ok', had: true })} onKeepOld={() => set({ photo: 'ok' })} onMove={() => set({ photo: 'move' })} onMoved={() => set({ photo: 'ok' })} />;
  else if (at === 'country') screen = <S.CountryScreen step={step} query={a.countryQuery} onQuery={(countryQuery) => set({ countryQuery })} options={match(countries, a.countryQuery)} picked={a.country} pickedName={countries.find((c) => c.id === a.country)?.name ?? ''} onPick={(country) => set({ country })} mark={mark} />;
  else if (at === 'year') screen = <S.YearScreen step={step} picked={a.year} now={NOW} onPick={(year) => set({ year })} />;
  else if (at === 'partner') screen = <S.PartnerScreen step={step} picked={a.partner} onPick={(partner) => set({ partner })} />;
  else if (at === 'ideal') screen = <S.IdealScreen step={{ ...step, onNext: () => { const no = bad('pline', a.ideal.line); if (no) setProblem(no); else next(); } }} value={a.ideal} onChange={(ideal) => set({ ideal })} onSkip={next} problem={problem} />;
  else if (at === 'wa') screen = <S.WhatsAppScreen step={step} value={a.wa} onChange={(wa) => set({ wa })} shown={a.waShown} onShown={() => set({ waShown: !a.waShown })} />;
  else if (at === 'youre') screen = <S.YoureInScreen card={card} fromEvent={!!flags['Came from an event']} onMore={() => { setFailed(''); setAt('extra'); }} onLeave={leave} onOrganiser={() => to('Find or create your page')} />;
  else if (at === 'extra') {
    const e = EXTRAS[xi];
    const text = a.text[e.k] ?? '';
    const list = a.lists[e.k] ?? [];
    const setText = (v: string) => { setProblem(''); set({ text: { ...a.text, [e.k]: v } }); };
    const setList = (v: string[]) => set({ lists: { ...a.lists, [e.k]: v } });
    screen = (
      <S.ExtraScreen
        extra={e} card={card} count={`Extra ${xi + 1} of ${EXTRAS.length}`} text={text} onText={setText}
        options={e.k === 'languages' ? match(languages, a.query) : STYLES} picked={list} onPick={(id) => setList(list.includes(id) ? list.filter((v) => v !== id) : [...list, id])}
        query={a.query} onQuery={(query) => set({ query })} added={list}
        onAdd={() => { const t = text.trim(); if (t) set({ lists: { ...a.lists, [e.k]: list.includes(t) ? list : [...list, t] }, text: { ...a.text, [e.k]: '' } }); }}
        onRemove={(v) => setList(list.filter((x) => x !== v))} problem={problem} error={failed === `extra${xi}`}
        onBack={() => (xi ? (setXi(xi - 1), setFailed('')) : go('youre'))} onSkip={advanceExtra}
        onNext={() => {
          const no = bad(e.k, text);
          if (no) return setProblem(no);
          if (failsNow()) return;
          if (e.kind === 'adds' && text.trim()) set({ lists: { ...a.lists, [e.k]: [...list, text.trim()] }, text: { ...a.text, [e.k]: '' } });
          advanceExtra();
        }}
      />
    );
  } else if (at === 'redo') screen = <S.Message title="Take a new photo" sub="Your photo still has a background. We now remove the background on every profile." main="Upload photo" onMain={newPhoto} quiet="Not now" onQuiet={leave} />;
  else if (at === 'usedup') screen = <S.Message title="Add your photo tomorrow" sub="You have used all of today&rsquo;s photo tries. You can carry on for now. We will ask again next time you sign in." main="Carry on" onMain={() => to('The Bachata Calendar website')} quiet="My tickets" onQuiet={() => to('My tickets')} />;
  else if (at === 'needphoto') screen = <S.Message title="Add your photo" sub="Every dancer has a photo. Add yours to carry on. Your tickets are still under Tickets." main="Upload photo" onMain={newPhoto} quiet="My tickets" onQuiet={() => to('My tickets')} />;
  else if (at === 'broken') screen = <S.Message title="That did not work" sub="Something went wrong. Check your connection and try again." main="Try again" onMain={() => go(resume)} quiet="Back to the calendar" onQuiet={() => to('The Bachata Calendar website')} />;
  else if (at === 'welcome') screen = <S.Message card={card} title="Welcome back" sub={`Your answers are saved. You were on question ${steps.indexOf(resume) + 1} of ${steps.length}.`} main="Carry on where I was" onMain={() => go(resume)} quiet="Not now" onQuiet={leave} />;
  else if (at === 'me') screen = <Me answers={a} missing={musts} onStep={go} />;
  else screen = <S.Message title={out} sub="This opens the screen we already have. It is not redrawn in this picture." main="Open Me" onMain={() => go('me')} />;

  return (
    <>
      <div className="demo" data-demo>{DEMOS.map((d) => <button type="button" key={d} className={flags[d] ? 'on' : ''} onClick={() => demo(d)}>{d}</button>)}</div>
      <div className="phone">{at === 'me' ? screen : <div className="dc">{screen}</div>}</div>
    </>
  );
}

const TODO: Record<string, string> = { name: 'Add your first name', city: 'Add your city', lead: 'Choose how you dance', photo: 'Add your photo', year: 'Add when you started dancing' };

function Me({ answers, missing, onStep }: { answers: Answers; missing: string[]; onStep: (s: string) => void }) {
  const [stack, setStack] = useState<string[]>(['me']);
  const [outName, setOutName] = useState('');
  const [mode, setMode] = useState<'left' | 'done' | 'hidden'>('left');
  const [share, setShare] = useState('');
  const [link, setLink] = useState<M.LinkState>({ step: 1, email: '', code: '', linked: '', sure: false, message: '' });
  const [fb, setFb] = useState({ kind: 'Something else', text: '', message: '' });
  const at = stack[stack.length - 1];
  const push = (s: string) => { setShare(''); setStack([...stack, s]); };
  const out = (where: string) => { setOutName(where); push('out'); };

  const started = !!(answers.name || answers.city || answers.role || answers.photo === 'ok');
  const has = filled(answers);
  const left = missing.filter((k) => !has[k]);
  const first = started && mode !== 'done' ? left.find((k) => TODO[k]) : undefined;
  const done = mode === 'done';
  const card: Card = {
    name: answers.name.trim() || (started ? 'Your name' : 'Sam'),
    line: started ? [answers.role, answers.city].filter(Boolean).join(' · ') : 'Follower · London',
    photo: answers.photo === 'ok' || !started ? face : undefined,
  };
  const styles = !first && !!answers.year;
  const action = done ? 'Edit my profile' : first ? TODO[first] : styles ? 'Pick your favourite styles' : TODO.year;
  const nextLine = done ? 'Your profile is complete.' : first ? `${left.length} things left. Next: ${TODO[first]}.` : styles ? '2 things left. Next: Pick your favourite styles.' : '3 things left. Next: Add when you started dancing.';

  let body: ReactNode;
  if (at === 'me') body = <M.MeHome card={card} hidden={mode === 'hidden'} pct={done ? 100 : first ? 30 : 70} next={nextLine} action={action} done={done} shareNote={share}
    onMain={() => (first ? onStep(first) : out(done ? 'Edit my profile' : styles ? 'The question about your styles' : 'The question about when you started dancing'))}
    onPublic={() => out('Your public page')} onShare={() => setShare('Your phone’s share menu opens here, with the link to your page.')} onEdit={() => out('Edit my profile')} onLink={() => push('link')} onSettings={() => push('settings')} onAccount={() => out('Account settings')} />;
  else if (at === 'settings') body = <M.SettingsScreen onOut={out} onFeedback={() => push('feedback')} onInstall={() => push('install')} />;
  else if (at === 'link') body = <M.LinkScreen v={link} set={(p) => setLink((v) => ({ ...v, message: '', ...p }))}
    onSend={() => setLink((v) => (/^\S+@\S+\.\S+$/.test(v.email.trim()) ? { ...v, step: 2, message: '' } : { ...v, message: 'Enter a valid email, like you@example.com.' }))}
    onCheck={() => setLink((v) => (/^\d{6}$/.test(v.code.trim()) ? { ...v, step: 1, linked: v.email.trim(), email: '', code: '', message: 'Linked. In this picture any 6 numbers pass.' } : { ...v, message: 'Type the 6 numbers from the email.' }))}
    onUnlink={() => setLink((v) => ({ ...v, linked: '', sure: false }))} />;
  else if (at === 'feedback') body = <M.FeedbackScreen kind={fb.kind} onKind={(kind) => setFb({ ...fb, kind })} text={fb.text} onText={(text) => setFb({ ...fb, text, message: '' })} message={fb.message}
    onSend={() => setFb(fb.text.trim() ? { ...fb, text: '', message: 'Thank you. We read every message.' } : { ...fb, message: 'Write a message to send it.' })} />;
  else if (at === 'install') body = <M.InstallScreen />;
  else body = <><h1>{outName}</h1><p className="out">This opens the screen we already have. It is not redrawn in this picture.</p></>;

  return (
    <div className="me">
      <div className="demo" data-demo style={{ margin: '0 0 10px' }}>
        {([['left', 'Something left'], ['done', 'Profile complete'], ['hidden', 'Profile hidden']] as const).map(([k, label]) => (
          <button type="button" key={k} style={{ borderColor: '#151311', color: mode === k ? '#fffaf0' : '#151311', background: mode === k ? '#151311' : 'none' }} onClick={() => { setMode(k); setStack(['me']); }}>{label}</button>
        ))}
      </div>
      {stack.length > 1 ? <button type="button" className="back" onClick={() => setStack(stack.slice(0, -1))}>&larr; Back</button> : null}
      <div className="screen">{body}</div>
      <M.Tabs onTab={out} onMe={() => setStack(['me'])} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><App /></QueryClientProvider>,
);
