// Prototype only. Made-up data; nothing is sent anywhere.
import './stub';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/dancer-app/screens/onboarding/posterFonts.css';
import { GlobalHeader } from '@/components/GlobalHeader';
import { CityProvider } from '@/contexts/CityContext';
import { SearchProvider } from '@/components/search/SearchProvider';
import { AuthProvider } from '@/hooks/useAuth';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { PosterCity, PosterLead, PosterPartner, PosterPhoto, PosterYears } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { EmailCode, FindYourself, Finished, HomeCard, HomeDoor, IsThisYou, TeachList, TeachName, TeachYears, ToldUs, UndoClaim, type Found } from './views/Journey';
import { TeacherPage } from './views/TeacherPage';
import photo from './face.jpg';

const PEOPLE: Found[] = [
  { id: '1', name: 'Carlos Mendes', city: 'London', photo },
  { id: '2', name: 'Carla Nunez', city: 'Leeds' },
  { id: '3', name: 'Carlito Reyes', city: '' },
];
const STYLES = ['Sensual', 'Dominican', 'Moderna', 'Fusion', 'Traditional'];
const PRIVATE = ['Yes, one person', 'Yes, couples', 'Yes, small groups'];

const STEPS = [
  ['home', 'Home door'], ['page', 'Teacher page'], ['find', 'Find yourself'], ['you', 'Is this you?'], ['told', 'Page taken'], ['code', 'Email code'],
  ['name', 'Not listed: name'], ['city', 'No city yet: city'],
  ['years', 'Years teaching'], ['styles', 'Styles'], ['private', 'Private lessons'],
  ['lead', 'Dancer: lead or follow'], ['dyears', 'Dancer: years'], ['partner', 'Dancer: partner'], ['face', 'Dancer: photo'],
  ['done', 'Finished page'], ['undo', 'Your undo page'],
] as const;
type Step = (typeof STEPS)[number][0];
const CASES: Partial<Record<Step, [string, string][]>> = {
  home: [['out', 'Signed out'], ['in', 'Signed in or card closed']],
  page: [['free', 'No owner'], ['mine', 'Your page'], ['taken', 'Someone else']],
  find: [['ok', 'Names found'], ['none', 'No name'], ['loading', 'Loading'], ['failed', 'No signal']],
  you: [['free', 'Free'], ['taken', 'Taken']],
  code: [['ok', 'Normal'], ['wrong', 'Wrong code'], ['many', 'Too many tries'], ['held', 'Already has a page']],
  done: [['claimed', 'Claimed'], ['new', 'Not listed'], ['waiting', 'Organiser link'], ['off', 'Switched off']],
  undo: [['ask', 'Ask'], ['already', 'Already undone'], ['denied', 'Not admin']],
};
const ERRORS: Record<string, string> = {
  wrong: 'That code is not right. Check the newest email.',
  many: 'Too many tries. Try again in an hour.',
  held: 'You already have a page. Message us to move it.',
};

/** Every screen and state in order, for the Next button. */
const ALL: [Step, string][] = STEPS.flatMap(([s]) => (CASES[s] ?? [['ok', '']]).map(([c]): [Step, string] => [s, c]));

const Home = ({ slim, onOpen, onClose }: { slim: boolean; onOpen: () => void; onClose: () => void }) => (
  <div style={{ transform: 'translateZ(0)', paddingTop: 60 }}>
    <AuthProvider><CityProvider><SearchProvider>
      <GlobalHeader />
      {slim ? <HomeDoor onOpen={onOpen} /> : <HomeCard onJoin={() => {}} onTeach={onOpen} onClose={onClose} />}
      <div style={{ margin: '0 12px', height: 420, borderRadius: 14, border: '1px dashed hsl(var(--border))', display: 'grid', placeItems: 'center', fontSize: 13, opacity: 0.6 }}>Map and events sit here, as today</div>
    </SearchProvider></CityProvider></AuthProvider>
  </div>
);

const App = () => {
  const [step, setStep] = useState<Step>('home');
  const [kase, setCase] = useState('out');
  const [query, setQuery] = useState('Car');
  const [me, setMe] = useState<Found>(PEOPLE[0]);
  const [listed, setListed] = useState(true);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [words, setWords] = useState('');
  const [told, setTold] = useState(false);
  const [years, setYears] = useState('');
  const [styles, setStyles] = useState<string[]>([]);
  const [priv, setPriv] = useState<string[]>([]);
  const [dyear, setDyear] = useState<number | null>(null);
  const [partner, setPartner] = useState<'yes' | 'no' | null>(null);
  const [copied, setCopied] = useState(false);
  const [undone, setUndone] = useState(false);
  const go = (s: Step, c?: string) => { window.scrollTo(0, 0); setStep(s); setCase(c ?? CASES[s]?.[0][0] ?? 'ok'); setCopied(false); setUndone(false); };
  const next = () => { const i = ALL.findIndex(([s, c]) => s === step && c === kase); go(...ALL[(i + 1) % ALL.length]); };
  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const rows = kase === 'ok' ? PEOPLE.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()) && query.trim()) : [];
  const facts = [years && `Teaching ${years} years`, styles.join(', ')].filter(Boolean) as string[];
  const dancer = (child: React.ReactNode, back: Step) => (
    <div className="dancer-app" data-look="poster"><PosterFrame onBack={() => go(back)}>{child}</PosterFrame></div>
  );
  return (
    <>
      <style>{'#bar{position:fixed;left:0;right:0;top:0;height:44px;z-index:2147483000;display:flex;gap:4px;padding:4px;box-sizing:border-box;background:#222}#bar button{width:44px;flex:none;border-radius:8px;border:1px solid #666;background:#222;color:#fff}#bar select{flex:1;min-width:0;border-radius:8px;border:1px solid #666;background:#222;color:#fff;font-size:13px}#stage{padding-top:44px;min-height:100vh;display:flex;flex-direction:column}#stage>.dancer-app{flex:1;padding:8px 16px}.dancer-app[data-look=poster] .poster-signup button.poster-signup-q{display:block;width:100%;text-align:center;min-height:48px}.dancer-app[data-look=poster] .poster-signup button.poster-signup-o{width:100%}'}</style>
      <div id="bar">
        <select aria-label="Screen" data-testid="screen" value={step} onChange={(e) => go(e.target.value as Step)}>
          {STEPS.map(([k, l], i) => <option key={k} value={k}>{i + 1}. {l}</option>)}
        </select>
        {CASES[step] && (
          <select aria-label="Case" data-testid="case" value={kase} onChange={(e) => setCase(e.target.value)}>
            {CASES[step]!.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        )}
        <button type="button" aria-label="Next screen" data-testid="next" onClick={next}>&rsaquo;</button>
      </div>
      <div id="stage" key={step}>
        {step === 'home' && <Home slim={kase === 'in'} onOpen={() => go('find')} onClose={() => setCase('in')} />}
        {step === 'page' && (
          <div style={{ transform: 'translateZ(0)' }}><AuthProvider><CityProvider><SearchProvider>
            <div style={{ paddingTop: 60 }}>
            <GlobalHeader />
              <TeacherPage name={PEOPLE[0].name} city={PEOPLE[0].city} photo={photo} owner={kase as 'free' | 'mine' | 'taken'} onClaim={() => { setMe(PEOPLE[0]); setListed(true); go('you'); }} onEdit={() => {}} />
            </div>
          </SearchProvider></CityProvider></AuthProvider></div>
        )}
        {step === 'find' && (
          <FindYourself query={kase === 'none' ? 'Zed' : query} onQuery={setQuery} rows={rows} state={kase === 'loading' ? 'loading' : kase === 'failed' ? 'failed' : 'ok'}
            onPick={(f) => { setMe(f); setListed(true); go('you'); }} onNotListed={() => { setListed(false); setMe({ id: 'new', name: query, city: '' }); go('code'); }}
            onRetry={() => go('find')} onBack={() => go('home')} />
        )}
        {step === 'you' && <IsThisYou teacher={me} taken={kase === 'taken'} onYes={() => go('code')} onNo={() => go('find')} onTell={() => { setTold(false); go('told'); }} />}
        {step === 'told' && <ToldUs sent={told} words={words} onWords={setWords} onSend={() => setTold(true)} onBack={() => go(told ? 'home' : 'you')} />}
        {step === 'code' && (
          <EmailCode sent={sent || kase !== 'ok'} email={email || 'you@example.com'} onEmail={setEmail} code={code} onCode={setCode} error={ERRORS[kase]}
            onSend={() => setSent(true)} onCheck={() => go(!listed ? 'name' : me.city ? 'years' : 'city')} onBack={() => { if (sent) setSent(false); else go(listed ? 'you' : 'find'); }} />
        )}
        {step === 'name' && <TeachName value={listed ? '' : me.name} onChange={(name) => { setListed(false); setMe({ id: 'new', name, city: '' }); }} onNext={() => go('city')} onBack={() => go('code')} />}
        {step === 'city' && dancer(<PosterCity profile={{ based_city_id: me.city || null, city_name: me.city || null } as never} busy={false} error={null} onSubmit={(d) => { setMe({ ...me, city: String(d.based_city_id) }); go('years'); }} />, listed ? 'code' : 'name')}
        {step === 'years' && <TeachYears value={years} onChange={setYears} onNext={() => go('styles')} onBack={() => go(!listed ? 'city' : 'code')} />}
        {step === 'styles' && <TeachList title="What do you teach?" line="Tick everything you teach." options={STYLES} picked={styles} onToggle={(v) => setStyles(flip(styles, v))} onNext={() => go('private')} onBack={() => go('years')} />}
        {step === 'private' && <TeachList title="Private lessons?" line="Tick what you give. Nothing ticked means none." options={PRIVATE} picked={priv} onToggle={(v) => setPriv(flip(priv, v))} onNext={() => go('lead')} onBack={() => go('styles')} />}
        {step === 'lead' && dancer(<PosterLead profile={{ dance_role: null } as never} plain onSubmit={() => go('dyears')} />, 'private')}
        {step === 'dyears' && dancer(<PosterYears year={dyear} onPick={setDyear} plain onContinue={() => go('partner')} />, 'lead')}
        {step === 'partner' && dancer(<PosterPartner answer={partner as never} onAnswer={setPartner} plain onContinue={() => go('face')} />, 'dyears')}
        {step === 'face' && dancer(<PosterPhoto photoUrl={null} send={async () => {}} onSignIn={() => {}} onStage={() => {}} plain onContinue={() => go('done', listed ? 'claimed' : 'new')} />, 'partner')}
        {step === 'done' && (
          <Finished name={me.name} city={me.city} photo={me.photo} facts={facts} fresh={kase === 'claimed'} waiting={kase === 'waiting'} off={kase === 'off'} copied={copied}
            onShare={() => setCopied(true)} onSee={() => {}} onNotMe={() => { go('find'); }} />
        )}
        {step === 'undo' && <UndoClaim teacher={me} email="carlos@example.com" state={undone ? 'done' : (kase as 'ask' | 'already' | 'denied')} onUndo={() => setUndone(true)} />}
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter><App /></MemoryRouter></QueryClientProvider>,
);
