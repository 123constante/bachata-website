// Prototype only. Made-up data; nothing is sent anywhere. Every screen is the app's own component.
import './stub';
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/dancer-app/screens/onboarding/posterFonts.css';
import '@/modules/teacher-way-in/teachWayIn.css';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { PosterCity, PosterLead, PosterPartner, PosterPartnerSheet, PosterPhoto, PosterYears } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import type { PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { Finished, TeachList, TeachName, TeachYears } from '@/modules/teacher-way-in/views/Journey';
import { PrivateArea, PrivateAsk, PrivateKinds, PrivateYesNo } from '@/modules/teacher-way-in/views/PrivateLessons';
import { ASK_WAYS, AT_HOME, areaNeeded, askHref, priceOf, type AskWay } from '@/modules/teacher-way-in/privateAsk';
import { ALSO_CALLED, STYLE_NAMES, styleGroups } from '@/modules/areas/shared/teachingStyles';
import { Header } from '@/modules/person-page/restore/Header';
import { TeacherCards } from '@/modules/person-page/restore/TeacherDjCards';
import { PrivateLessonsBox, type PrivateLessons } from '@/modules/person-page/restore/PrivateLessonsBox';
import { rt } from '@/modules/person-page/restore/tokens';
import photo from './face.jpg';

/** The app's real style list, in its groups. Dominican and Traditional are one choice. */
const STYLE_GROUPS = styleGroups([]);
/**
 * Compulsory first (1 to 5), then the ones that can be skipped. The third value is the question number on the
 * counter: the screens that only come after a "yes" keep their question's number, so "n of 9" stays true.
 */
const STEPS = [
  ['name', '1. Name', 1], ['city', '2. City', 2], ['styles', '3. Styles', 3], ['lead', '4. Lead or follow', 4], ['face', '5. Face photo', 5],
  ['years', '6. Years teaching (skip)', 6],
  ['private', '7. Private lessons (skip)', 7], ['p1', '7. After yes, 1 of 3: who and where', 7], ['p2', '7. After yes, 2 of 3: area and price', 7], ['p3', '7. After yes, 3 of 3: ask button', 7],
  ['dyears', '8. Years dancing (skip)', 8],
  ['partner', '9. Partner (skip)', 9], ['psheet', '9. After yes: your ideal partner', 9],
  ['done', 'Finished page', 0],
  ['page', 'Teacher page: private lessons, with price', 0], ['pageask', 'Teacher page: private lessons, Ask for price', 0],
] as const;
type Step = (typeof STEPS)[number][0];

/** Made-up lessons for the teacher page when the questions were not answered in this visit. */
const MADE_UP: PrivateLessons = {
  kinds: ['One-to-one', 'Couple', 'Wedding dance'], places: ['My studio', 'Your home'], area: 'North London', miles: 5, fromPounds: 40,
  ask: { href: askHref('whatsapp', '+44 7700 900123') as string, opens: ASK_WAYS[0].opens },
};

const App = () => {
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState('Carlos Mendes');
  const [city, setCity] = useState<string | null>(null);
  const [styles, setStyles] = useState<string[]>([]);
  const [years, setYears] = useState('');
  const [dyear, setDyear] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  // Private lessons: every answer is kept while the person moves back and forth, and through an error.
  const [priv, setPriv] = useState<'yes' | 'no' | null>(null);
  const [kinds, setKinds] = useState<string[]>([]);
  const [places, setPlaces] = useState<string[]>([]);
  const [area, setArea] = useState('');
  const [miles, setMiles] = useState<number | null>(null);
  const [price, setPrice] = useState('');
  const [way, setWay] = useState<AskWay | null>(null);
  const [values, setValues] = useState<Record<AskWay, string>>({ whatsapp: '', instagram: '', email: '' });
  const [err, setErr] = useState<string | null>(null);
  // Dance partner: the app's own draft shape.
  const [pd, setPd] = useState<PartnerDraftV3>({ answer: null, kinds: [], role: null, years: null, details: '' });

  const i = STEPS.findIndex(([s]) => s === step);
  const n = STEPS[i][2];
  const go = (at: number) => { window.scrollTo(0, 0); setCopied(false); setErr(null); setStep(STEPS[Math.max(0, Math.min(at, STEPS.length - 1))][0]); };
  const at = (k: Step) => go(STEPS.findIndex(([s]) => s === k));
  /** The picker opens any screen on its own, so an "after yes" screen gets the answers that lead to it. */
  const jump = (k: Step) => {
    if (k === 'p1' || k === 'p2' || k === 'p3') setPriv('yes');
    if (k === 'p2' && !places.length) { setKinds((x) => (x.length ? x : ['One-to-one'])); setPlaces(['My studio', AT_HOME]); }
    if (k === 'psheet') setPd((d) => ({ ...d, answer: 'yes' }));
    at(k);
  };
  const next = () => go(i + 1);
  // "No" and Skip jump over the screens that only come after a "yes", so Back jumps over them too.
  const back = () => (step === 'dyears' && priv !== 'yes' ? at('private') : step === 'done' ? at('partner') : go(i - 1));
  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const poster = (child: ReactNode) => (
    <div className="dancer-app" data-look="poster"><PosterFrame n={n || undefined} onBack={i ? back : undefined}>{child}</PosterFrame></div>
  );
  const facts = [years && `Teaching ${years} years`, styles.join(', '), priv === 'yes' && 'Private lessons'].filter(Boolean) as string[];

  const typedPrice = priceOf(price);
  const typedAsk = way ? askHref(way, values[way]) : null;
  const answered = priv === 'yes' && kinds.length > 0 && places.length > 0;
  const lessons = (withPrice: boolean): PrivateLessons => {
    const mine: PrivateLessons = answered
      ? {
          kinds, places, area: areaNeeded(places) ? area.trim() || null : null, miles: places.includes(AT_HOME) ? miles : null,
          fromPounds: typeof typedPrice === 'number' ? typedPrice : MADE_UP.fromPounds,
          ask: way && typedAsk ? { href: typedAsk, opens: ASK_WAYS.find((a) => a.way === way)!.opens } : MADE_UP.ask,
        }
      : MADE_UP;
    return withPrice ? mine : { ...mine, fromPounds: null };
  };
  const partnerScreen = (sheet: boolean) => poster(
    <>
      <PosterPartner answer={pd.answer} onAnswer={(a) => setPd({ ...pd, answer: a })} plain onContinue={() => (pd.answer === 'yes' ? at('psheet') : at('done'))} onSkip={() => { setPd({ ...pd, answer: null }); at('done'); }} />
      {sheet ? <PosterPartnerSheet draft={pd} onChange={setPd} onClose={() => at('partner')} onSave={() => at('done')} onSkip={() => at('done')} /> : null}
    </>,
  );
  const teacherPage = (withPrice: boolean) => (
    <MemoryRouter>
      <div data-testid="restore-teacher-page" style={{ flex: 1, background: '#0B1426', color: rt.ink, fontFamily: rt.fonts.body, fontSize: 13, lineHeight: '18.85px' }}>
        <div className="mx-auto" style={{ maxWidth: 480, padding: '20px 12px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Header name={name} photo={photo} nationality={null} city={city ?? 'London'} />
          <TeacherCards
            card={{ kind: 'teacher', title: 'Teacher', headline: `${years || '6'} years teaching`, styles: styles.length ? styles : ['Sensual bachata', 'Dominican bachata'], next: [{ eventId: 'made-up', day: '14', month: 'JAN', date: 'Thursday 14 Jan', time: '19:30', name: 'Bachata Thursdays', venue: 'Made-up Studio' }], noClassesNote: 'No classes coming up', emptyNote: null }}
            about={{ bio: 'I teach bachata in small groups and one-to-one. (Made-up text.)', from: null, languages: 'English, Portuguese', instagram: null, website: null }}
            state="loaded"
            lessons={<PrivateLessonsBox lessons={lessons(withPrice)} />}
          />
        </div>
      </div>
    </MemoryRouter>
  );
  return (
    <>
      <style>{'#bar{position:fixed;left:0;right:0;top:0;height:44px;z-index:2147483000;display:flex;gap:4px;padding:4px;box-sizing:border-box;background:#222}#bar button{width:44px;flex:none;border-radius:8px;border:1px solid #666;background:#222;color:#fff}#bar select{flex:1;min-width:0;border-radius:8px;border:1px solid #666;background:#222;color:#fff;font-size:13px}#stage{padding-top:44px;min-height:100vh;display:flex;flex-direction:column}#stage>.teach-way{flex:1;min-height:calc(100dvh - 44px)}#stage .dancer-app[data-look=poster] .poster-signup:has(.poster-signup-mid>.poster-signup-foot){min-height:calc(100dvh - 62px)}#stage .dancer-app[data-look=poster] .poster-signup:has(.poster-signup-rows){height:calc(100dvh - 62px);min-height:0}#stage .dancer-app[data-look=poster] .poster-signup-sheet{top:104px}'}</style>
      <div id="bar">
        <select aria-label="Screen" data-testid="screen" value={step} onChange={(e) => jump(e.target.value as Step)}>
          {STEPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button type="button" aria-label="Next screen" data-testid="next" onClick={() => jump(STEPS[(i + 1) % STEPS.length][0])}>&rsaquo;</button>
      </div>
      <div id="stage" key={step}>
        {step === 'page' ? teacherPage(true) : null}
        {step === 'pageask' ? teacherPage(false) : null}
        {step === 'page' || step === 'pageask' ? null : <div className="teach-way">
        {step === 'name' && <TeachName n={n} value={name} onChange={setName} onNext={next} onBack={back} />}
        {step === 'city' && poster(<><PosterCity profile={{ based_city_id: city, city_name: city } as never} busy={false} error={null} onSubmit={(d) => { setCity(String(d.based_city_id)); next(); }} notes={undefined} />
          <p className="teach-note">Next: a few questions and a photo of your face. Everyone can see your name, city and photo.</p></>)}
        {step === 'styles' && <TeachList n={n} title="What do you teach?" line="Tick everything you teach." options={STYLE_NAMES} groups={STYLE_GROUPS} also={ALSO_CALLED} picked={styles} onToggle={(v) => setStyles(flip(styles, v))} onNext={next} onBack={back} />}
        {step === 'lead' && poster(<PosterLead profile={{ dance_role: null } as never} plain onSubmit={next} />)}
        {step === 'face' && poster(<PosterPhoto photoUrl={null} send={async () => {}} onSignIn={() => {}} onStage={() => {}} plain onContinue={next} />)}
        {step === 'years' && <TeachYears n={n} value={years} onChange={setYears} onNext={next} onSkip={() => { setYears(''); next(); }} onBack={back} />}
        {step === 'private' && <PrivateYesNo n={n} answer={priv} onAnswer={setPriv} onNext={() => (priv === 'yes' ? at('p1') : at('dyears'))} onSkip={() => { setPriv(null); at('dyears'); }} onBack={back} />}
        {step === 'p1' && <PrivateKinds n={n} kinds={kinds} places={places} onKind={(v) => setKinds(flip(kinds, v))} onPlace={(v) => setPlaces(flip(places, v))} onNext={next} onBack={back} />}
        {step === 'p2' && <PrivateArea n={n} places={places} area={area} miles={miles} price={price} error={err} onArea={setArea} onMiles={setMiles} onPrice={(v) => { setErr(null); setPrice(v); }} onNext={() => (typedPrice === 'bad' ? setErr('Type the price as a whole number, like 40. Or leave it empty.') : next())} onBack={back} />}
        {step === 'p3' && <PrivateAsk n={n} way={way} values={values} error={err} onWay={(w) => { setErr(null); setWay(w); }} onValue={(w, v) => { setErr(null); setValues({ ...values, [w]: v }); }} onNext={() => (typedAsk ? next() : setErr(ASK_WAYS.find((a) => a.way === way)?.bad ?? 'Pick one way.'))} onBack={back} />}
        {step === 'dyears' && poster(<PosterYears year={dyear} onPick={setDyear} plain onContinue={next} onSkip={() => { setDyear(null); next(); }} />)}
        {step === 'partner' && partnerScreen(false)}
        {step === 'psheet' && partnerScreen(true)}
        {step === 'done' && <Finished name={name} city={city ?? 'London'} photo={photo} facts={facts} fresh={false} copied={copied} onShare={() => setCopied(true)} onSee={() => at('page')} onNotMe={() => {}} onMessage={() => {}} />}
        </div>}
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
