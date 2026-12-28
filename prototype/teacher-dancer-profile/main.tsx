// Prototype only. Made-up data; nothing is sent anywhere. Every screen is the app's own component.
import './stub';
import { useEffect, useState, type ReactNode } from 'react';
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
import { PosterCity, PosterLead, PosterPartner, PosterPhoto, PosterYears } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import type { PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { Finished, TeachList, TeachName, TeachYears } from '@/modules/teacher-way-in/views/Journey';
import { PrivateArea, PrivateAsk, PrivateKinds, PrivateYesNo } from '@/modules/teacher-way-in/views/PrivateLessons';
import { PartnerIdeal } from '@/modules/teacher-way-in/views/PartnerIdeal';
import { MoreQuestions } from '@/modules/setup-profile/MoreQuestions';
import { WORDS, loadOptions } from '@/modules/setup-profile/moreQuestionData';
import type { Choice } from '@/modules/setup-profile/MoreQuestions';
import { loadCountries, type Country } from '@/constants/countries';
import { FlagIcon } from '@/components/ui/nationality-picker';
import { ASK_WAYS, AT_HOME, areaNeeded, askHref, priceOf, type AskWay } from '@/modules/teacher-way-in/privateAsk';
import { ALSO_CALLED, STYLE_NAMES, styleGroups } from '@/modules/areas/shared/teachingStyles';
import { Header, Tabs } from '@/modules/person-page/restore/Header';
import { TopRow } from '@/modules/person-page/restore/TopRow';
import { TeacherCards } from '@/modules/person-page/restore/TeacherDjCards';
import { PrivateLessonsBox, type PrivateLessons } from '@/modules/person-page/restore/PrivateLessonsBox';
import { rt } from '@/modules/person-page/restore/tokens';
import photo from './face.jpg';

/** The app's real style list, in its groups. Dominican and Traditional are one choice. */
const STYLE_GROUPS = styleGroups([]);
/**
 * One rule: the nine compulsory questions first (1 to 9 of 9, no skip), then the ones that can be skipped. The third
 * value is the counter: a number = "n of 9"; x1..x3 = "Extra n of N", where N counts only the extras this person
 * gets (partner details only come after "yes" at question 8). Screens after a "yes" keep their question's counter.
 */
const STEPS = [
  ['name', '1. Name', 1], ['city', '2. City', 2], ['styles', '3. Styles', 3], ['lead', '4. Lead or follow', 4], ['face', '5. Face photo', 5],
  ['nation', '6. Roots (country)', 6], ['dyears', '7. Years dancing', 7], ['partner', '8. Dance partner, yes or no', 8], ['wa', '9. WhatsApp', 9],
  ['years', 'Extra 1. Years teaching (skip)', 'x1'],
  ['private', 'Extra 2. Private lessons (skip)', 'x2'], ['p1', 'Extra 2. After yes, 1 of 3: who and where', 'x2'], ['p2', 'Extra 2. After yes, 2 of 3: area and price', 'x2'],
  ['p3', 'Extra 2. After yes, 3 of 3: ask button, saved contacts', 'x2'], ['p3b', 'Extra 2. After yes, 3 of 3: ask button, nothing saved', 'x2'],
  ['psheet', 'Extra 3. Partner details (skip; only after yes at 8)', 'x3'],
  ['done', 'Finished page', 0],
  ['page', 'Teacher page: private lessons, with price', 0], ['pageask', 'Teacher page: private lessons, Ask for price', 0],
] as const;
type Step = (typeof STEPS)[number][0];

/** Made-up lessons for the teacher page when the questions were not answered in this visit. */
const MADE_UP: PrivateLessons = {
  kinds: ['One-to-one', 'Couple', 'Wedding dance'], places: ['My studio', 'Your home'], area: 'North London', miles: 5, fromPounds: 60, facts: ['Complete beginners welcome', 'No partner needed'], firstLesson: 'Discounted', teaches: 'Both', firstPlan: 'We chat about your goals, I watch you dance, then we fix one thing. (Made-up text.)',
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
  const [lfacts, setLfacts] = useState<string[]>([]);
  const [teaches, setTeaches] = useState<string | null>(null);
  const [first, setFirst] = useState<string | null>(null);
  const [plan, setPlan] = useState('');
  const [places, setPlaces] = useState<string[]>([]);
  const [area, setArea] = useState('');
  const [miles, setMiles] = useState<number | null>(null);
  const [price, setPrice] = useState('');
  const [way, setWay] = useState<AskWay | null>(null);
  const [values, setValues] = useState<Record<AskWay, string>>({ whatsapp: '', instagram: '' });
  const [err, setErr] = useState<string | null>(null);
  const [nation, setNation] = useState<string | null>(null);
  // The live step's own loader: every country plus the four home nations, the common ones first.
  const [countries, setCountries] = useState<{ options: readonly Choice[]; byCode: Record<string, Country> } | null>(null);
  useEffect(() => {
    let on = true;
    void Promise.all([loadOptions('nationality'), loadCountries()]).then(([options, all]) => { if (on) setCountries({ options, byCode: Object.fromEntries(all.map((c) => [c.code, c])) }); });
    return () => { on = false; };
  }, []);
  const flagOf = (o: Choice) => {
    const c = countries?.byCode[o.id];
    return c ? <span aria-hidden="true" style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, marginRight: 10 }}><FlagIcon country={c} style={{ width: 28, height: 19, borderRadius: 3, fontSize: 20 }} /></span> : null;
  };
  const [wa, setWa] = useState('');
  /** Optional Instagram name, asked under WhatsApp at question 9; kept here so Back and errors never clear it. */
  const [insta, setInsta] = useState('');
  const instaName = insta.trim().replace(/^@/, '');
  const instaOk = insta.trim() !== '' && askHref('instagram', insta) !== null;
  // Dance partner: the app's own draft shape.
  const [pd, setPd] = useState<PartnerDraftV3>({ answer: null, kinds: [], role: null, years: null, details: '' });

  const i = STEPS.findIndex(([s]) => s === step);
  const tag = STEPS[i][2];
  const n = typeof tag === 'string' ? `Extra ${tag.slice(1)} of ${pd.answer === 'yes' ? 3 : 2}` : tag;
  /** Saved contacts the ask-button screen may reuse: the WhatsApp from question 9 and a saved Instagram. Never the sign-in email or phone. */
  const savedContacts = step === 'p3b' ? {} : { whatsapp: wa.trim() || '+44 7700 900123', instagram: instaOk ? `@${instaName}` : '' };
  const afterPrivate = () => at(pd.answer === 'yes' ? 'psheet' : 'done');
  const go = (at: number) => { window.scrollTo(0, 0); setCopied(false); setErr(null); setStep(STEPS[Math.max(0, Math.min(at, STEPS.length - 1))][0]); };
  const at = (k: Step) => go(STEPS.findIndex(([s]) => s === k));
  /** The picker opens any screen on its own, so an "after yes" screen gets the answers that lead to it. */
  const jump = (k: Step) => {
    if (k === 'p1' || k === 'p2' || k === 'p3' || k === 'p3b') setPriv('yes');
    if (k === 'p3' || k === 'p3b') setWay(null);
    // Picker only: the saved case and the page screens open with a made-up Instagram when none was typed.
    if ((k === 'p3' || k === 'page' || k === 'pageask') && !insta.trim()) setInsta('@carlosmendes');
    if (k === 'p2' && !places.length) { setKinds((x) => (x.length ? x : ['One-to-one'])); setPlaces(['My studio', AT_HOME]); }
    if (k === 'psheet') setPd((d) => ({ ...d, answer: 'yes' }));
    at(k);
  };
  const next = () => go(i + 1);
  // Back steps over the screens this person never saw.
  const back = () => (step === 'psheet' ? at(priv === 'yes' ? 'p3' : 'private') : step === 'p3b' ? at('p2') : step === 'done' ? at(pd.answer === 'yes' ? 'psheet' : 'private') : go(i - 1));
  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const poster = (child: ReactNode) => (
    <div className="dancer-app" data-look="poster"><PosterFrame n={n || undefined} onBack={i ? back : undefined}>{child}</PosterFrame></div>
  );
  const facts = [years && `Teaching ${years} years`, styles.join(', '), priv === 'yes' && 'Private lessons'].filter(Boolean) as string[];

  const typedPrice = priceOf(price);
  const askValue = way ? (savedContacts as Partial<Record<AskWay, string>>)[way]?.trim() || values[way] : '';
  const typedAsk = way ? askHref(way, askValue) : null;
  const answered = priv === 'yes' && kinds.length > 0 && places.length > 0;
  const lessons = (withPrice: boolean): PrivateLessons => {
    const mine: PrivateLessons = answered
      ? {
          kinds, places, facts: lfacts, firstLesson: first, teaches, firstPlan: plan, area: areaNeeded(places) ? area.trim() || null : null, miles: places.includes(AT_HOME) ? miles : null,
          fromPounds: typeof typedPrice === 'number' ? typedPrice : MADE_UP.fromPounds,
          ask: way && typedAsk ? { href: typedAsk, opens: ASK_WAYS.find((a) => a.way === way)!.opens } : MADE_UP.ask,
        }
      : MADE_UP;
    return withPrice ? mine : { ...mine, fromPounds: null };
  };
  const partnerScreen = () => poster(
    <PosterPartner answer={pd.answer} onAnswer={(a) => setPd({ ...pd, answer: a })} plain onContinue={() => at('wa')} />,
  );
  /** The live teacher page's own parts in its own order: top row, header, tabs, cards. framed = inside the Finished screen. */
  const teacherPage = (withPrice: boolean, framed = false) => (
    <MemoryRouter>
      <div data-testid="restore-teacher-page" style={{ flex: 1, background: '#0B1426', color: rt.ink, fontFamily: rt.fonts.body, fontSize: 13, lineHeight: '18.85px' }}>
        <div className="mx-auto" style={{ maxWidth: 480, padding: framed ? '0 10px 16px' : '0 12px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <TopRow backHref="/teachers" shareUrl="https://example.com/teachers/made-up" shareTitle={`${name} on Bachata Calendar`} />
          <Header name={name} photo={photo} nationality={nation ?? 'BR'} city={city ?? 'London'} />
          <Tabs roles={['dancer', 'teacher']} current="teacher" slug="made-up" />
          <TeacherCards
            card={{ kind: 'teacher', title: 'Teacher', headline: `${years || '6'} years teaching`, styles: styles.length ? styles : ['Sensual bachata', 'Dominican bachata'], next: [{ eventId: 'made-up', day: '14', month: 'JAN', date: 'Thursday 14 Jan', time: '19:30', name: 'Bachata Thursdays', venue: 'Made-up Studio' }], noClassesNote: 'No classes coming up', emptyNote: null }}
            about={{ bio: 'I teach bachata in small groups and one-to-one. (Made-up text.)', from: null, languages: 'English, Portuguese', instagram: instaOk ? { label: `@${instaName}`, href: `https://www.instagram.com/${instaName}/` } : null, website: null }}
            state="loaded"
            lessons={<PrivateLessonsBox lessons={lessons(withPrice)} />}
            whatsapp={{ label: wa.trim() || '+44 7700 900123', href: askHref('whatsapp', wa)?.split('?')[0] ?? 'https://wa.me/447700900123' }}
          />
        </div>
      </div>
    </MemoryRouter>
  );
  return (
    <>
      <style>{'#bar{position:fixed;left:0;right:0;top:0;height:44px;z-index:2147483000;display:flex;gap:4px;padding:4px;box-sizing:border-box;background:#222}#bar button{width:44px;flex:none;border-radius:8px;border:1px solid #666;background:#222;color:#fff}#bar select{flex:1;min-width:0;border-radius:8px;border:1px solid #666;background:#222;color:#fff;font-size:13px}#stage{padding-top:44px;min-height:100vh;display:flex;flex-direction:column}#stage>.teach-way{flex:1;min-height:calc(100dvh - 44px)}#stage .spf.pq{height:calc(100dvh - 44px)}#stage .dancer-app[data-look=poster] .poster-signup:has(.poster-signup-mid>.poster-signup-foot){min-height:calc(100dvh - 62px)}#stage .dancer-app[data-look=poster] .poster-signup:has(.poster-signup-rows){height:calc(100dvh - 62px);min-height:0}'}</style>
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
        {step === 'private' && <PrivateYesNo n={n} answer={priv} onAnswer={setPriv} onNext={() => (priv === 'yes' ? at('p1') : afterPrivate())} onSkip={() => { setPriv(null); afterPrivate(); }} onBack={back} />}
        {step === 'p1' && <PrivateKinds n={n} kinds={kinds} places={places} facts={lfacts} teaches={teaches} onFact={(v) => setLfacts(flip(lfacts, v))} onTeach={setTeaches} onKind={(v) => setKinds(flip(kinds, v))} onPlace={(v) => setPlaces(flip(places, v))} onNext={next} onBack={back} />}
        {step === 'p2' && <PrivateArea n={n} places={places} area={area} miles={miles} price={price} first={first} onFirst={setFirst} plan={plan} onPlan={setPlan} error={err} onArea={setArea} onMiles={setMiles} onPrice={(v) => { setErr(null); setPrice(v); }} onNext={() => (typedPrice === 'bad' ? setErr('Type the price as a whole number, like 60. Or leave it empty.') : next())} onBack={back} />}
        {(step === 'p3' || step === 'p3b') && <PrivateAsk n={n} way={way} saved={savedContacts} values={values} error={err} onWay={(w) => { setErr(null); setWay(w); }} onValue={(w, v) => { setErr(null); setValues({ ...values, [w]: v }); }} onNext={() => (typedAsk ? afterPrivate() : setErr(ASK_WAYS.find((a) => a.way === way)?.bad ?? 'Pick one way.'))} onBack={back} />}
        {step === 'nation' && <MoreQuestions step="nationality" {...WORDS.nationality} count={`${n} of 9`} options={countries?.options ?? []} loading={!countries} mark={flagOf} picked={nation ? [nation] : []} onPick={setNation} onBack={back} onContinue={next} />}
        {step === 'dyears' && poster(<PosterYears year={dyear} onPick={setDyear} plain onContinue={next} />)}
        {step === 'wa' && <MoreQuestions step="whatsapp" {...WORDS.whatsapp} lead="Students see this number on your page." count={`${n} of 9`} text={wa} onText={(v) => { setErr(null); setWa(v); }} below={<>
          <p style={{ margin: '14px 0 8px', fontSize: 15, lineHeight: '21px', fontWeight: 700, color: '#151311' }}>Instagram (optional)</p>
          <input className="f" type="text" autoCapitalize="none" autoComplete="off" aria-label="Instagram name (optional)" placeholder="@yourname" value={insta} onChange={(e) => { setErr(null); setInsta(e.target.value); }} />
          <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: '18px', color: '#6b645b' }}>Students see it on your page.</p>
        </>} error={err} onBack={back} onContinue={() => (!askHref('whatsapp', wa) ? setErr('Type the number with its country code, like +44 7700 900123.') : insta.trim() && !instaOk ? setErr(ASK_WAYS.find((a) => a.way === 'instagram')!.bad) : next())} />}
        {step === 'partner' && partnerScreen()}
        {step === 'psheet' && <PartnerIdeal n={n} draft={pd} onChange={setPd} onNext={() => at('done')} onSkip={() => at('done')} onBack={back} />}
        {step === 'done' && <Finished name={name} city={city ?? 'London'} photo={photo} facts={facts} page={teacherPage(priv !== 'yes' || price.trim() !== '', true)} fresh={false} copied={copied} onShare={() => setCopied(true)} onSee={() => at('page')} onNotMe={() => {}} onMessage={() => {}} />}
        </div>}
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
