// Prototype only. Made-up data; nothing is sent anywhere. Every screen is the app's own component.
import './stub';
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/dancer-app/screens/onboarding/posterFonts.css';
import '@/modules/teacher-way-in/teachWayIn.css';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { PosterCity, PosterLead, PosterPartner, PosterPhoto, PosterYears } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { Finished, TeachList, TeachName, TeachYears } from '@/modules/teacher-way-in/views/Journey';
import { ALSO_CALLED, STYLE_NAMES, styleGroups } from '@/modules/areas/shared/teachingStyles';
import photo from './face.jpg';

/** The app's real style list, in its groups. Dominican and Traditional are one choice. */
const STYLE_GROUPS = styleGroups([]);
const PRIVATE = ['Yes, one person', 'Yes, couples', 'Yes, small groups'];
/** Compulsory first (1 to 5), then the ones that can be skipped. */
const STEPS = [
  ['name', '1. Name'], ['city', '2. City'], ['styles', '3. Styles'], ['lead', '4. Lead or follow'], ['face', '5. Face photo'],
  ['years', '6. Years teaching (skip)'], ['private', '7. Private lessons (skip)'], ['dyears', '8. Years dancing (skip)'], ['partner', '9. Partner (skip)'], ['done', 'Finished page'],
] as const;
type Step = (typeof STEPS)[number][0];

const App = () => {
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState('Carlos Mendes');
  const [city, setCity] = useState<string | null>(null);
  const [styles, setStyles] = useState<string[]>([]);
  const [priv, setPriv] = useState<string[]>([]);
  const [years, setYears] = useState('');
  const [dyear, setDyear] = useState<number | null>(null);
  const [partner, setPartner] = useState<'yes' | 'no' | null>(null);
  const [copied, setCopied] = useState(false);
  const i = STEPS.findIndex(([s]) => s === step);
  const n = i + 1;
  const go = (at: number) => { window.scrollTo(0, 0); setCopied(false); setStep(STEPS[Math.max(0, Math.min(at, STEPS.length - 1))][0]); };
  const next = () => go(i + 1);
  const back = () => go(i - 1);
  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const poster = (child: ReactNode) => (
    <div className="dancer-app" data-look="poster"><PosterFrame n={n} onBack={i ? back : undefined}>{child}</PosterFrame></div>
  );
  const facts = [years && `Teaching ${years} years`, styles.join(', ')].filter(Boolean) as string[];
  return (
    <>
      <style>{'#bar{position:fixed;left:0;right:0;top:0;height:44px;z-index:2147483000;display:flex;gap:4px;padding:4px;box-sizing:border-box;background:#222}#bar button{width:44px;flex:none;border-radius:8px;border:1px solid #666;background:#222;color:#fff}#bar select{flex:1;min-width:0;border-radius:8px;border:1px solid #666;background:#222;color:#fff;font-size:13px}#stage{padding-top:44px;min-height:100vh;display:flex;flex-direction:column}#stage>.teach-way{flex:1;min-height:calc(100dvh - 44px)}#stage .dancer-app[data-look=poster] .poster-signup:has(.poster-signup-mid>.poster-signup-foot){min-height:calc(100dvh - 62px)}#stage .dancer-app[data-look=poster] .poster-signup:has(.poster-signup-rows){height:calc(100dvh - 62px);min-height:0}'}</style>
      <div id="bar">
        <select aria-label="Screen" data-testid="screen" value={step} onChange={(e) => go(STEPS.findIndex(([s]) => s === e.target.value))}>
          {STEPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button type="button" aria-label="Next screen" data-testid="next" onClick={() => go((i + 1) % STEPS.length)}>&rsaquo;</button>
      </div>
      <div id="stage" key={step}><div className="teach-way">
        {step === 'name' && <TeachName n={n} value={name} onChange={setName} onNext={next} onBack={back} />}
        {step === 'city' && poster(<><PosterCity profile={{ based_city_id: city, city_name: city } as never} busy={false} error={null} onSubmit={(d) => { setCity(String(d.based_city_id)); next(); }} notes={undefined} />

          <p className="teach-note">Next: a few questions and a photo of your face. Everyone can see your name, city and photo.</p></>)}
        {step === 'styles' && <TeachList n={n} title="What do you teach?" line="Tick everything you teach." options={STYLE_NAMES} groups={STYLE_GROUPS} also={ALSO_CALLED} picked={styles} onToggle={(v) => setStyles(flip(styles, v))} onNext={next} onBack={back} />}
        {step === 'lead' && poster(<PosterLead profile={{ dance_role: null } as never} plain onSubmit={next} />)}
        {step === 'face' && poster(<PosterPhoto photoUrl={null} send={async () => {}} onSignIn={() => {}} onStage={() => {}} plain onContinue={next} />)}
        {step === 'years' && <TeachYears n={n} value={years} onChange={setYears} onNext={next} onSkip={() => { setYears(''); next(); }} onBack={back} />}
        {step === 'private' && <TeachList n={n} title="Private lessons?" line="Tick what you give. Nothing ticked means none." options={PRIVATE} picked={priv} onToggle={(v) => setPriv(flip(priv, v))} onNext={next} onSkip={() => { setPriv([]); next(); }} onBack={back} />}
        {step === 'dyears' && poster(<PosterYears year={dyear} onPick={setDyear} plain onContinue={next} onSkip={() => { setDyear(null); next(); }} />)}
        {step === 'partner' && poster(<PosterPartner answer={partner} onAnswer={setPartner} plain onContinue={next} onSkip={() => { setPartner(null); next(); }} />)}
        {step === 'done' && <Finished name={name} city={city ?? 'London'} photo={photo} facts={facts} fresh={false} copied={copied} onShare={() => setCopied(true)} onSee={() => {}} onNotMe={() => {}} onMessage={() => {}} />}
      </div></div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
