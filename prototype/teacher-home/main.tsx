// Prototype only. Made-up data; nothing is sent anywhere. This file is the wiring: it holds
// the pickers and the journey between screens. The screen files only show what they are given.
import './stub';
import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import './look.css';
import './look-soft.css';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import DancerBell from '@/modules/dancer-app/shell/DancerBell';
import { Copy } from 'lucide-react';
import { Go, Quiet, Sheet, StateCard, Toast, BLOCKED } from './parts';
import { AREAS, DRAFTS, ERROR_FALLBACK, LESSON_SUMMARY, ME, SECTIONS, WORDS, areasFor, leftOf, makeGigs, measure, pageShareText, shareText, type Draft, type Gig, type Role, type TeachRole } from './data';
import { TeacherHome, type HomeMain, type HomeState } from './screens/TeacherHome';
import { TeacherDetails } from './screens/TeacherDetails';
import { AreaBar, SwitchSheet } from './screens/SwitchSheet';
import { DancerBar } from './screens/DancerBar';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { YourAreas } from './screens/YourAreas';
import photo from './face.jpg';
import dancerHome from './dancer-home.jpg';
loadGigPosterFonts();

type Screen = 'dancer' | 'home' | 'details' | 'areas';
type Acct = 'dancerOnly' | 'teacher' | 'all4' | 'saidNo';

const SCREENS: [Screen, string][] = [['dancer', 'Switch button and sheet'], ['home', 'Teacher home'], ['details', 'Teacher details'], ['areas', 'Your areas']];
const CASES: Record<Screen, [string, string][]> = {
  dancer: [['dancerOnly', 'Dancer only'], ['teacher', 'Dancer and teacher'], ['all4', 'All 4 areas'], ['loading', 'Sheet loading'], ['error', 'Sheet did not load'], ['signedOut', 'Signed out']],
  home: [['many', 'Many (12 events)'], ['one', 'One event'], ['empty', 'No line-ups'], ['hidden', 'Page hidden (unfinished)'], ['new', 'New: no details'], ['max', '105 dates'], ['nopage', 'Events with no page'], ['slow', 'Line-ups slow'], ['lineupError', 'Line-ups did not load'], ['detailsError', 'Details did not load'], ['loading', 'Loading'], ['error', 'Error'], ['signedOut', 'Signed out'], ['noProfile', 'No dancer profile'], ['notAdded', 'Not a teacher yet'], ['saidNo', 'Said no before']],
  details: [['most', 'Some details'], ['none', 'No details'], ['fromDancer', 'Ticked from dancer profile'], ['one', 'One style'], ['twenty', '20 styles'], ['full', 'Finished'], ['saveFail', 'Save failed'], ['oldBoxes', 'Private lessons: old boxes'], ['returnTo', 'Came from another screen'], ['loading', 'Loading'], ['error', 'Error'], ['signedOut', 'Signed out'], ['noProfile', 'No dancer profile']],
  areas: [['teacher', 'Dancer and teacher'], ['dancerOnly', 'Dancer only'], ['all4', 'All 4 areas'], ['saidNo', 'Said no before'], ['loading', 'Loading'], ['error', 'Error'], ['signedOut', 'Signed out'], ['noProfile', 'No dancer profile']],
};
const ALL: [Screen, string][] = SCREENS.flatMap(([s]) => CASES[s].map(([c]): [Screen, string] => [s, c]));
const NEWBIE: Draft = { ...DRAFTS.none, photo: 'yes', city: 'London' };
const same = (a: Draft, b: Draft) => JSON.stringify(a) === JSON.stringify(b);

const App = () => {
  const [screen, setScreen] = useState<Screen>('dancer');
  const [kase, setKase] = useState('dancerOnly');
  const [role, setRole] = useState<TeachRole>('teacher');
  const [look, setLook] = useState<'pale' | 'dark'>('pale');
  document.documentElement.dataset.look = look;
  const [acct, setAcct] = useState<Acct>('dancerOnly');
  const [saved, setSaved] = useState<Draft>(DRAFTS.most);
  const [draft, setDraft] = useState<Draft>(DRAFTS.most);
  /** The saved details of each teaching area, so the Switch sheet and Your areas read the same status as its home. */
  const [savedBy, setSavedBy] = useState<Record<TeachRole, Draft>>({ teacher: DRAFTS.most, dj: DRAFTS.most });
  const [fromDancer, setFromDancer] = useState(false);
  const [switchOpen, setSwitchOpen] = useState(false);
  const [doYou, setDoYou] = useState<TeachRole | null>(null);
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const [share, setShare] = useState<{ title: string; text: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [shake, setShake] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [hint, setHint] = useState(false);
  const [cameFrom, setCameFrom] = useState<Role | null>(null);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2500); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { if (!shake) return; const t = setTimeout(() => setShake(false), 350); return () => clearTimeout(t); }, [shake]);

  /** Jump straight to a screen and situation (the pickers, and every journey step). */
  const show = (s: Screen, k: string, r: TeachRole = role, fresh = false) => {
    setScreen(s); setKase(k); setRole(r);
    setSwitchOpen(s === 'dancer' && (k === 'loading' || k === 'error'));
    setDoYou(null); setLeave(null); setShare(null); setNote(null); setShowAll(false);
    setSaving(false); setSaveError(null); setErrors({}); setUploading(false); setFromDancer(false); setHint(s === 'dancer' && k === 'teacher');
    if (s === 'dancer' || s === 'areas') {
      if (['dancerOnly', 'teacher', 'all4', 'saidNo'].includes(k)) setAcct(k as Acct);
      const keep = screen === 'home' || screen === 'details' ? { ...savedBy, [role]: saved } : savedBy;
      setSavedBy(fresh ? { teacher: k === 'all4' ? DRAFTS.full : DRAFTS.most, dj: DRAFTS.most } : keep);
    }
    if (s === 'home') {
      const d = k === 'hidden' ? DRAFTS.hidden : k === 'new' ? NEWBIE : k === 'empty' || k === 'max' ? DRAFTS.full : DRAFTS.most;
      setSaved(d); setDraft(d);
    }
    if (s === 'details') {
      const base = k === 'none' ? DRAFTS.none : k === 'fromDancer' ? NEWBIE : k === 'one' ? DRAFTS.one : k === 'twenty' ? DRAFTS.twenty : k === 'full' ? DRAFTS.full : DRAFTS.most;
      setSaved(base);
      setDraft(k === 'fromDancer' ? DRAFTS.fromDancer : k === 'saveFail' ? { ...base, partner_role: 'Both', years_teaching: '7', bio: `${base.bio} New: Sunday socials.` } : base);
      setFromDancer(k === 'fromDancer');
      setSaveError(k === 'saveFail' ? ERROR_FALLBACK : null);
    }
    window.scrollTo(0, 0);
  };
  const next = () => { const i = ALL.findIndex(([s, c]) => s === screen && c === kase); const [s, c] = ALL[(i + 1) % ALL.length]; show(s, c, role, true); };

  const sections = SECTIONS[role][kase === 'oldBoxes' ? 'oldBoxes' : 'withPicker'];
  const dirty = !same(saved, draft);
  const mSaved = useMemo(() => measure(sections, saved), [sections, saved]);
  const mDraft = useMemo(() => measure(sections, draft), [sections, draft]);
  const inArea = screen === 'home' || screen === 'details';
  const acctNow: Acct = inArea && (kase === 'notAdded' || kase === 'saidNo') ? (kase === 'saidNo' ? 'saidNo' : 'dancerOnly') : inArea && role === 'dj' ? 'all4' : inArea && (acct === 'dancerOnly' || acct === 'saidNo') ? 'teacher' : acct;
  const leftFor = (r: TeachRole) => leftOf(inArea && r === role ? mSaved : measure(SECTIONS[r].withPicker, savedBy[r]));
  const rows = areasFor(acctNow, photo, { teacher: leftFor('teacher'), dj: leftFor('dj') });
  const current: Role = screen === 'dancer' ? 'dancer' : screen === 'areas' ? (cameFrom ?? 'dancer') : role;
  const myName = role === 'dj' && typeof saved.dj_name === 'string' && saved.dj_name ? saved.dj_name : ME.name;

  /** Leaving a form with unsaved edits asks first; everything else just goes. */
  const guard = (go: () => void) => { if (screen === 'details' && dirty && !['loading', 'error', 'signedOut', 'noProfile'].includes(kase)) setLeave(() => go); else go(); };

  const gigs: Gig[] = useMemo(() => {
    if (kase === 'many' || kase === 'slow' || kase === 'detailsError') return makeGigs(12, 30, role);
    if (kase === 'one') return makeGigs(1, 1, role);
    if (kase === 'hidden') return makeGigs(3, 8, role);
    if (kase === 'max') return makeGigs(14, 105, role);
    if (kase === 'nopage') return makeGigs(2, 5, role).map((g) => ({ ...g, hasPage: false }));
    return [];
  }, [kase, role]);
  const dates = gigs.reduce((n, g) => n + 1 + g.more, 0);
  const homeState: HomeState = (['loading', 'error', 'signedOut', 'noProfile', 'notAdded', 'saidNo'] as string[]).includes(kase) ? (kase as HomeState) : 'ready';
  const homeMain: HomeMain = !mSaved.pageLive ? 'finish' : gigs.some((g) => g.hasPage) ? 'tell' : mSaved.liveMissing.length ? 'needed' : 'page';
  const w = WORDS[role];

  const signIn = () => { show(screen, CASES[screen][0][0]); setToast('Signed in'); };
  const openArea = (r: Role) => {
    setSwitchOpen(false);
    setCameFrom(screen === 'dancer' ? 'dancer' : screen === 'areas' ? cameFrom : role);
    if (r === 'dancer') show('dancer', acct);
    else if (r === 'organiser') setNote('This opens the organiser area. It is not part of this drawing.');
    else {
      const keep = inArea && r === role ? saved : savedBy[r];
      const m = measure(SECTIONS[r].withPicker, keep);
      show('home', !m.pageLive ? 'hidden' : m.liveMissing.length ? 'new' : r === 'dj' ? 'one' : 'many', r);
      setSaved(keep); setDraft(keep);
    }
  };
  const addArea = (r: Role) => {
    if (r === 'teacher' || r === 'dj') { setSwitchOpen(false); setDoYou(r); }
    else if (r === 'organiser') setNote('This opens the organiser area, where you set up your first event. It is not part of this drawing.');
    else setNote('This opens your dancer profile to finish it. It is not part of this drawing.');
  };
  const saidYes = () => { const r = doYou!; setAcct(r === 'dj' || acct === 'all4' ? 'all4' : 'teacher'); setCameFrom(screen === 'dancer' ? 'dancer' : cameFrom); show('details', r === 'teacher' ? 'fromDancer' : 'none', r); };
  const saidNo = () => { setDoYou(null); if (acct === 'dancerOnly') setAcct('saidNo'); if (screen === 'home') setKase('saidNo'); };

  const save = () => {
    const bad: Record<string, string> = {};
    const y = String(draft.years_teaching ?? '').trim();
    if (role === 'teacher' && y !== '' && (!/^\d+$/.test(y) || Number(y) > 80)) bad.years_teaching = 'Years must be a whole number from 0 to 80.';
    if ([...String(draft.bio ?? '')].length > 280) bad.bio = 'This can be up to 280 characters.';
    setErrors(bad);
    if (Object.keys(bad).length) { setShake(true); return; }
    setSaving(true); setSaveError(null);
    setTimeout(() => {
      setSaving(false);
      if (kase === 'saveFail') { setSaveError(ERROR_FALLBACK); return; }
      setSaved(draft); setFromDancer(false); setToast('Saved');
    }, 700);
  };
  const addPhoto = () => { setUploading(true); setTimeout(() => { setUploading(false); setDraft((d) => ({ ...d, photo: 'yes' })); }, 1200); };

  const openSwitch = () => { setHint(false); setSwitchOpen(true); };
  const siteHome = () => guard(() => setNote('This goes back to the Bachata Calendar home page. It is not part of this drawing.'));
  // The dancer area keeps its live top bar, outside the drawing's styles. Only the first-visit tip is ours.
  const liveBar = current === 'dancer' ? (
    <div style={{ paddingTop: 44 }}><DancerBar name={ME.name} photo={photo} dot={rows.some((r) => r.have === 'added' && r.role !== 'dancer' && !!r.left)} signedOut={kase === 'signedOut'} bell={<DancerBell />} onOpen={openSwitch} onSiteHome={siteHome} /></div>
  ) : null;
  const bar = current === 'dancer' ? (hint && kase !== 'signedOut' ? (
    <div style={{ position: 'relative' }}>
      <div className="th-hint" role="status" data-testid="switch-hint" style={{ top: 8 }}>
        <span>You also have a <b>Teacher area. Tap here to go there.</b></span>
        <button type="button" onClick={() => setHint(false)} aria-label="Close this tip">&times;</button>
      </div>
    </div>
  ) : null) : (
    <AreaBar current={current} name={current === 'dancer' ? ME.name : myName} photo={photo} dot={rows.some((r) => r.have === 'added' && r.role !== current && !!r.left)}
      onOpen={() => { setHint(false); setSwitchOpen(true); }} onSiteHome={() => guard(() => setNote('This goes back to the Bachata Calendar home page. It is not part of this drawing.'))}
      signedOut={kase === 'signedOut'} bell={<div data-profile="dancer" className="dancer-app th-bell"><DancerBell /></div>}
      hint={hint ? { text: 'You also have a', strong: 'Teacher area. Tap here to go there.' } : null} onHintClose={() => setHint(false)} />
  );

  return (
    <>
      <style>{'#bar{position:fixed;left:0;right:0;top:0;height:44px;z-index:2147483000;display:flex;gap:4px;padding:4px;box-sizing:border-box;background:#222}#bar button{width:44px;flex:none;border-radius:8px;border:1px solid #666;background:#222;color:#fff}#bar select{flex:1;min-width:0;border-radius:8px;border:1px solid #666;background:#222;color:#fff;font-size:13px}#stage{padding-top:44px;min-height:100vh}body{margin:0;background:#fff}'}</style>
      <div id="bar">
        <select aria-label="Screen" data-testid="screen" value={screen} onChange={(e) => show(e.target.value as Screen, CASES[e.target.value as Screen][0][0], role, true)}>
          {SCREENS.map(([k, l], i) => <option key={k} value={k}>{i + 1}. {l}</option>)}
        </select>
        <select aria-label="Situation" data-testid="case" value={kase} onChange={(e) => show(screen, e.target.value, role, true)}>
          {CASES[screen].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select aria-label="Words" data-testid="words" value={role} style={{ flex: '0 0 84px' }} onChange={(e) => show(screen, kase, e.target.value as TeachRole, true)}>
          <option value="teacher">Teacher</option>
          <option value="dj">DJ</option>
        </select>
        <select aria-label="Look" data-testid="look" value={look} style={{ flex: '0 0 66px' }} onChange={(e) => setLook(e.target.value as 'pale' | 'dark')}>
          <option value="pale">Pale soft</option>
          <option value="dark">Dark soft</option>
        </select>
        <button type="button" aria-label="Next situation" data-testid="next" onClick={next}>&rsaquo;</button>
      </div>

      {liveBar}
      <div id="stage" className="th" data-look={screen === 'dancer' ? undefined : look} style={liveBar ? { paddingTop: 0 } : undefined} data-role={current} data-screen={screen} data-case={kase}>
        {screen === 'dancer' ? (
          <>
            {bar}
            {kase === 'signedOut' ? (
              <div className="th-col th-body"><StateCard {...BLOCKED.signedOut} line="Sign in again to see your areas. You come straight back to this screen." onAction={signIn} testid="blocked" /></div>
            ) : (
              <div style={{ aspectRatio: '780 / 1586', overflow: 'hidden' }} aria-label="The dancer area home, as it is today (not redrawn)">
                <img src={dancerHome} alt="" style={{ display: 'block', width: '100%', marginTop: '-13.4%' }} />
              </div>
            )}
          </>
        ) : (
          <>
            {bar}
            {screen === 'home' ? (
              <TeacherHome role={role} state={homeState} name={myName} photo={saved.photo ? photo : undefined}
                pageLive={kase === 'detailsError' ? null : mSaved.pageLive} measure={mSaved} detailsFailed={kase === 'detailsError'}
                gigs={gigs} gigsState={kase === 'slow' ? 'loading' : kase === 'lineupError' ? 'error' : 'ready'} dates={dates} showAll={showAll} main={homeMain}
                onMain={() => (homeMain === 'tell' ? setShare({ title: w.tell, text: shareText(gigs.find((g) => g.hasPage)!) }) : homeMain === 'page' ? setShare({ title: 'Share my page', text: pageShareText(myName, role) }) : show('details', kase === 'new' ? 'fromDancer' : 'most'))}
                onTell={() => setShare({ title: w.tell, text: shareText(gigs.find((g) => g.hasPage)!) })}
                onEdit={() => { const keep = saved; show('details', 'most'); setSaved(keep); setDraft(keep); }}
                onSeePage={() => setNote(`This opens your public ${w.pageName}, as ${w.people} see it. It is not part of this drawing.`)}
                onShareGig={(g) => setShare({ title: `Share ${g.event}`, text: shareText(g) })}
                onOpenGig={(g) => setNote(`This opens the public page of ${g.event}. It is not part of this drawing.`)}
                onShowAll={() => setShowAll(true)} onRetry={() => show('home', 'many')} onSignIn={signIn}
                onFinishDancer={() => setNote('This opens your dancer profile to finish it. It is not part of this drawing.')} onAdd={() => setDoYou(role)} />
            ) : null}
            {screen === 'details' ? (
              <TeacherDetails role={role} state={(['loading', 'error', 'signedOut', 'noProfile'] as string[]).includes(kase) ? (kase as 'loading') : 'ready'}
                back={kase === 'returnTo' ? 'Back' : AREAS[role].word} name={ME.name} photo={photo} sections={sections} draft={draft} measure={mDraft}
                dirty={dirty} saving={saving} saveError={saveError} errors={errors} shake={shake} fromDancer={fromDancer}
                foundNumber="07700 900123" lessons={draft.offers_private === false ? null : draft.offers_private ? LESSON_SUMMARY : []} uploading={uploading}
                onChange={(k, v) => { setDraft((d) => ({ ...d, [k]: v })); setErrors((e) => { const { [k]: _gone, ...rest } = e; return rest; }); }}
                onSave={save} onBack={() => guard(() => { const keep = saved; show('home', !measure(sections, keep).pageLive ? 'hidden' : measure(sections, keep).liveMissing.length ? 'new' : 'many'); setSaved(keep); setDraft(keep); })}
                onPhoto={addPhoto} onLessons={() => guard(() => setNote('This opens the private lessons questions (/account/t/lessons), as today. It is not part of this drawing.'))}
                onRetry={() => show('details', 'most')} onSignIn={signIn} onFinishDancer={() => setNote('This opens your dancer profile to finish it. It is not part of this drawing.')} />
            ) : null}
            {screen === 'areas' ? (
              <YourAreas state={(['loading', 'error', 'signedOut', 'noProfile'] as string[]).includes(kase) ? (kase as 'loading') : 'ready'} back={cameFrom && cameFrom !== 'dancer' ? AREAS[cameFrom].word : 'Back to Me'}
                from={cameFrom} rows={rows} onBack={() => (cameFrom && cameFrom !== 'dancer' ? show('home', 'many', cameFrom as TeachRole) : show('dancer', acct))}
                onOpen={openArea} onAdd={addArea} onRetry={() => show('areas', acct)} onSignIn={signIn}
                onFinishDancer={() => setNote('This opens your dancer profile to finish it. It is not part of this drawing.')} />
            ) : null}
            <GlobalFooter />
          </>
        )}
      </div>

      {switchOpen ? (
        <SwitchSheet state={kase === 'loading' && screen === 'dancer' ? 'loading' : kase === 'error' && screen === 'dancer' ? 'error' : 'ready'} current={current} rows={rows}
          onGo={(r) => guard(() => openArea(r))} onAdd={addArea} onClose={() => setSwitchOpen(false)}
          onAllAreas={() => guard(() => { setSwitchOpen(false); setCameFrom(screen === 'dancer' ? 'dancer' : role); show('areas', acctNow); })} onRetry={() => show('dancer', acct)} />
      ) : null}

      {doYou ? (
        <Sheet title={WORDS[doYou].doYou} sub={WORDS[doYou].doYouLine} onClose={() => setDoYou(null)} testid="do-you" role={doYou}>
          <p className="th-note" style={{ margin: '0 0 14px' }}>This adds a {AREAS[doYou].area.toLowerCase()} next to your dancer area. Your dancer area stays as it is.</p>
          <Go onClick={saidYes} testid="do-you-yes">Yes</Go>
          <Quiet center onClick={saidNo} testid="do-you-skip">Skip for now</Quiet>
        </Sheet>
      ) : null}

      {leave ? (
        <Sheet title="Discard changes?" sub="What you changed is not saved yet. If you leave now, it is lost." onClose={() => setLeave(null)} testid="discard" role={role}>
          <Go onClick={() => setLeave(null)} testid="keep-editing">Keep editing</Go>
          <Quiet danger onClick={() => { const go = leave; setLeave(null); setSwitchOpen(false); setDraft(saved); go(); }} testid="discard-yes">Discard</Quiet>
        </Sheet>
      ) : null}

      {share ? (
        <Sheet title={share.title} sub="On a phone this opens the share menu (WhatsApp, Instagram, Messages). This is what gets sent:" onClose={() => setShare(null)} testid="share-sheet" role={role}>
          <div className="th-sharebox" data-testid="share-text">{share.text}</div>
          <Go onClick={() => { setShare(null); setToast('Link copied'); }} testid="share-copy"><Copy size={20} aria-hidden="true" />Copy link</Go>
        </Sheet>
      ) : null}

      {note ? (
        <Sheet title="Not drawn here" sub={note} onClose={() => setNote(null)} testid="note" role={current}>
          <Go onClick={() => setNote(null)}>OK</Go>
        </Sheet>
      ) : null}

      {toast ? <Toast>{toast}</Toast> : null}
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter><App /></MemoryRouter></QueryClientProvider>,
);
