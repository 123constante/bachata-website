// MOCKUP ONLY. An organiser makes a course: step 1, four course screens, a look at the page, the result and the page dancers see,
// inside the real shell, header and footer. Tapping walks the whole journey; each case only says where it starts.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { onRpc, onTable } from '../../shared/rpc';
import { AppChrome } from '@/components/AppChrome';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { DraftsBox } from '@/modules/organiser/p3/r4/DraftsBox';
import { StartScreen } from '@/modules/organiser/p3/new/StartGate';
import { FlyerStart } from '@/modules/organiser/p3/new/FlyerStart';
import { fullDate } from '@/modules/organiser/shared/dateWords';
import { QUOTA_COPY } from '@/modules/organiser/p3/new/serverDraft';
import { canBeDraft, classDates, classesWord, firstMissing, firstWrong, isBlank, isFree, missingFor, withAdding, type CourseMake, type Missing, type Status, type Step } from './courseMake';
import { FLYER, FLYER_VENUE, NOW, ORG, PAGES, blank, SCENES, TEACHERS, TODAY, VENUES, flyerRead, pageAnswer, programmeAnswer, raffleAnswer, sceneOf, type Left, type Refusal, type Scene, type Screen } from './data';
import { CarryOn, type Block } from './views/parts';
import { showField } from './views/showField';
import { StartTile } from './views/StartTile';
import { StartFlyer } from './views/StartFlyer';
import type { StartAnswers } from './views/StartParts';
import { CourseName } from './views/CourseName';
import { CourseDates } from './views/CourseDates';
import { CourseTeacher } from './views/CourseTeacher';
import { CoursePrice } from './views/CoursePrice';
import { CourseLook } from './views/CourseLook';
import { CourseDone, type Result } from './views/CourseDone';

// ---- made-up answers -------------------------------------------------------------------------
let page: { id: string; course: CourseMake; state?: Scene['page']; org?: string } | null = null;
let pages = 0;
const openPage = (course: CourseMake, state?: Scene['page'], org?: string) => { pages += 1; page = { id: `00000000-0000-4000-9300-${String(pages).padStart(12, '0')}`, course, state, org }; return page.id; };

onRpc('_my_dancer_profile_id_v1', () => '00000000-0000-4000-9100-000000000001');
onRpc('profile_complete_v1', () => true);
onRpc('organiser_home_v1', () => ({ today: TODAY, organisers: [] }));
onRpc('get_organiser_venue_options_v1', () => VENUES);
onRpc('get_public_teachers_list_v1', () => TEACHERS.map((t) => ({ entity_id: t.id, first_name: t.name.split(' ')[0], surname: t.name.split(' ')[1], hide_surname: false, photo_url: null })));
onRpc('organiser_search_people_v1', (a) => TEACHERS.filter((t) => t.name.toLowerCase().includes(String((a as { p_query?: string })?.p_query ?? '').toLowerCase())).map((t) => ({ id: t.id, display_name: t.name })));
onRpc('get_public_people_badges_v1', () => TEACHERS.map((t) => ({ id: t.id, name: t.name, roles: ['teacher'] })));
onRpc('get_nights_going_people_v1', (a) => ((a as { p_occurrence_ids?: string[] })?.p_occurrence_ids ?? []).map((id) => ({ occurrence_id: id, going_count: 0, people: [] })));
onRpc('get_nights_going_v1', (a) => ((a as { p_occurrence_ids?: string[] })?.p_occurrence_ids ?? []).map((id) => ({ occurrence_id: id, going_count: 0, people: [] })));
onRpc('raffle_event_box_v1', () => raffleAnswer(page));
onTable('dancer_profiles', () => []);
onRpc('event_view_p5', (a) => {
  if (!page) return null;
  if ((a as { p_viewer?: { shape?: string } })?.p_viewer?.shape === 'legacy_compat') return programmeAnswer(page.course);
  if (page.state === 'loading') return new Promise(() => undefined);
  if (page.state === 'error') throw new Error('made-up failure');
  return page.state === 'gone' ? null : pageAnswer(page.id, page.course, page.state, page.org);
});

/** Courses left unfinished: on this phone, or drafts on the site. Filled by Finish later, Save as draft and Cancel; read by My events and New event. */
type Kept = Left & { key: string };
let lefts: Kept[] = [];
let keys = 0;
const newKey = () => { keys += 1; return `00000000-0000-4000-9400-${String(keys).padStart(12, '0')}`; };
const keep = (k: Kept) => { lefts = [k, ...lefts.filter((l) => l.key !== k.key)]; };
const drop = (key: string) => { lefts = lefts.filter((l) => l.key !== key); };
const leftLine = (l: Left) => { const n = classDates(l.course).length; return `${l.ahead ? 'Newest changes only on this phone' : l.server ? 'Not live yet' : 'Only on this phone'} \u00b7 ${n ? classesWord(n) : 'No dates yet'}`; };
const leftName = (l: Left) => l.course.name.trim() || 'No name yet';

// ---- the journey -----------------------------------------------------------------------------
const ORDER: Step[] = ['name', 'dates', 'teacher', 'price', 'look'];
const STOPS = {
  limit: { title: QUOTA_COPY.open, button: QUOTA_COPY.deleteLink },
  daily: { title: QUOTA_COPY.daily, button: 'See my events' },
  helper: { title: `You cannot add events to ${ORG}.`, line: 'Ask its owner to make you a manager.', button: 'See my events' },
};

const SAFE = 'Your course is safe on this phone.';
/** The site said no to a save: why, and the one next step. */
const BLOCKS: Record<Refusal, Block & { button: string }> = {
  limit: { title: QUOTA_COPY.open, line: SAFE, button: QUOTA_COPY.deleteLink },
  daily: { title: QUOTA_COPY.daily, line: SAFE, button: 'See my events' },
  rights: { title: `You cannot add events to ${ORG} any more.`, line: `Ask its owner to make you a manager. ${SAFE}`, button: 'See my events' },
  started: { title: 'The first class has already started.', line: 'Pick a later date, then publish. Nothing was lost.', button: 'Change the dates' },
};
/** What each screen says came from the flyer. */
const FLYER_NOTES: Partial<Record<Step, string[]>> = {
  name: [`Name: ${FLYER.name}`, 'Photo: your flyer', `Flyer says: ${FLYER_VENUE}. It is not on our list, so pick or add the venue.`],
  dates: [`${classesWord(FLYER.picked.length)}, first ${fullDate(FLYER.picked[0], TODAY)}`, 'Check the times: they were hard to read.'],
  price: [`Whole course: \u00a3${FLYER.price}`],
};
/** The app's own flyer screen with a made-up photo reader. */
const flyerDeps = (little: boolean) => ({
  reencode: async (blob: Blob) => ({ blob, mime: 'image/jpeg' as const, ext: 'jpg' as const, width: 800, height: 800 }),
  token: async () => 'made-up', online: () => true,
  post: async () => { await new Promise((ok) => { setTimeout(ok, 700); }); return { status: 200, body: flyerRead(little) }; },
});

function Make({ scene, open }: { scene: Scene;
  /** Opened from the Drafts box. */
  open?: Kept }) {
  const navigate = useNavigate();
  const search = useLocation().search;
  // Coming back to New event: step 1 again, with the unfinished course on top of it.
  const [again, setAgain] = useState<Kept[]>(() => (open ? [] : lefts));
  const back = again.length > 0;
  const [key, setKey] = useState(() => open?.key ?? newKey());
  const [screen, setScreen] = useState<Screen>(open ? open.at : back ? 'start' : scene.screen);
  const [course, setCourse] = useState(open?.course ?? (back ? blank : scene.course));
  const [status, setStatus] = useState<Status>(scene.status ?? 'idle');
  const [start, setStart] = useState<StartAnswers>(back ? {} : scene.start ?? {});
  const [tried, setTried] = useState(!!scene.tried);
  const [badPicture, setBadPicture] = useState<string | null>(scene.badPicture ? 'That photo is over 10 MB. Pick a smaller one. JPEG, PNG or WebP.' : null);
  const [result, setResult] = useState<Result>(scene.result ?? 'live');
  /** A draft on the site, not only on this phone (SD1). */
  const [server, setServer] = useState(open ? open.server : !back && (!!scene.ahead || ((scene.screen === 'teacher' || scene.screen === 'price') && canBeDraft(scene.course))));
  /** Typed since the last save to the site. */
  const [typed, setTyped] = useState(open ? !!open.ahead : !back && !!scene.ahead);
  const ahead = server && typed;
  const [refused, setRefused] = useState<'draft' | 'publish' | null>(scene.refused ?? null);
  const [act, setAct] = useState<'next' | 'later'>(scene.act ?? 'next');
  /** Where to scroll after the next draw: a field, or the top (null). A new object each time, so the same field works twice. */
  const [jump, setJump] = useState<{ to: string | null } | null>(null);
  useEffect(() => { if (jump) showField(jump.to); }, [jump]);
  const [backIn, setBackIn] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(open || back ? null : scene.block ?? null);
  const [lost, setLost] = useState(!!scene.lost);
  const [already, setAlready] = useState(!!scene.already);
  /** The flyer screen is open, or its answers are in the fields. */
  const [flyer, setFlyer] = useState(open || back ? undefined : scene.flyer);
  const [checkTimes, setCheckTimes] = useState(scene.flyer === 'read');
  /** The organiser page it goes under: only said to people with more than one. */
  const [wasFor, setWasFor] = useState(open ? open.page : back ? undefined : scene.forPage);
  const o = new URLSearchParams(search).get('o');
  const pageName = PAGES.find((p) => p.id === o)?.name ?? wasFor;
  /** What the made-up site answers to the next save. */
  const [reply, setReply] = useState(scene.reply);
  const [at0, setAt0] = useState<Step>('name');
  const change = (p: Partial<CourseMake>) => { setTyped(true); setCourse((c) => ({ ...c, ...p })); };
  // The app's flyer screen opens "the form" when it has read enough: here that is the course's first screen.
  useEffect(() => {
    if (!search.includes('at=form')) return;
    setCourse(scene.flyer === 'little' ? { ...blank, name: FLYER.name, cover: FLYER.cover } : FLYER);
    setFlyer(scene.flyer === 'little' ? undefined : 'read'); setCheckTimes(scene.flyer !== 'little'); setTyped(true); setScreen('name');
  }, [search, scene.flyer]);
  const lookAt = useMemo(() => (screen === 'look' ? openPage(course, scene.page, pageName) : null), [screen, course, pageName, scene.page]);
  const stuck = status === 'offline' || status === 'signedout';
  const go = (s: Screen) => { setScreen(s); setTried(false); setBackIn(false); setRefused(null); setRefusal(null); setLost(false); if (!stuck) setStatus('idle'); setJump({ to: null }); };
  /** One line of "Before it can go live": its screen, at its field. */
  const fix = (m: Missing) => { if (m.step !== screen) go(m.step); setTried(true); setJump({ to: m.field }); };
  const at = ORDER.indexOf(screen as Step);

  /** The tap stops here: say what is wrong and go to it. An older "could not save" is no longer the news. */
  const stopAt = (to: string | null) => { setTried(true); if (status === 'error') setStatus('idle'); setJump({ to }); };
  const save = (tap: 'next' | 'later', then: () => void) => {
    setAct(tap); setStatus('saving'); setRefused(null); setRefusal(null); setBackIn(false);
    setTimeout(() => {
      setReply(undefined);
      if (reply === 'lost') { setStatus('error'); setLost(true); return; }
      if (reply === 'error' || reply === 'signedout') { setStatus(reply); return; }
      setStatus('idle');
      if (reply) { setRefusal(reply); setJump({ to: null }); return; }
      then();
    }, 500);
  };
  const next = () => {
    const c = withAdding(course, NOW);
    setCourse(c);
    const wrong = firstWrong(screen as Step, c, NOW, 'next');
    if (wrong) { stopAt(wrong); return; }
    const missing = missingFor(c, NOW);
    if (screen === 'price' && missing.length) { stopAt(null); return; }
    // Left on the look, and something is not right any more (a date has passed since).
    if (screen === 'look' && missing.length) { fix(missing[0]); return; }
    if (screen !== 'look') {
      // The look is the real page, so the site must have the newest first.
      if (screen === 'price' && status === 'offline') { setRefused('publish'); return; }
      // Before it can be a draft, and with no signal, it is kept on this phone: nothing to wait for.
      if (status === 'offline' || !canBeDraft(c)) { go(ORDER[at + 1]); return; }
      save('next', () => { setServer(true); setTyped(false); go(ORDER[at + 1]); });
      return;
    }
    if (status === 'offline') { setRefused('publish'); return; }
    save('next', () => { drop(key); setAlready(lost); setResult('live'); go('done'); });
  };
  const leave = (c: CourseMake, onSite: boolean) => { setAt0(screen as Step); keep({ key, course: c, at: screen as Step, server: onSite || server, ahead: !onSite && ahead, page: pageName }); if (onSite) { setServer(true); setTyped(false); } setResult(onSite ? 'draft' : 'phone'); go('done'); };
  const later = () => {
    const c = withAdding(course, NOW);
    setCourse(c);
    const wrong = firstWrong(screen as Step, c, NOW, 'later');
    if (wrong) { stopAt(wrong); return; }
    // Not enough for a draft on the site yet, so "saved" can only mean this phone.
    if (!canBeDraft(c)) { leave(c, false); return; }
    // The site just refused it: asking again would only say the same.
    if (refusal && refusal !== 'started') { leave(c, server && !typed); return; }
    if (status === 'offline') { if (server && !typed) leave(c, true); else if (refused) leave(c, false); else setRefused('draft'); return; }
    save('later', () => leave(c, true));
  };
  const step = {
    status, act, refused, backIn, saved: isBlank(course) ? null : ahead ? 'ahead' as const : server ? 'site' as const : 'phone' as const, onNext: next, onLater: later,
    onSignIn: () => { setStatus('idle'); setBackIn(true); },
    onBack: () => go(at > 0 ? ORDER[at - 1] : 'start'),
    page: pageName,
    fromFlyer: flyer === 'read' ? FLYER_NOTES[screen as Step] : undefined,
    block: refusal ? { ...BLOCKS[refusal], onTap: () => {
      if (refusal === 'started') { go('dates'); setJump({ to: 'cm-first' }); return; }
      keep({ key, course, at: screen as Step, server, ahead, page: pageName }); navigate(P3_PATHS.events);
    } } : null,
  };

  if (screen === 'start' && scene.gate === 'pick' && !pageName) return <StartScreen gate={{ s: 'pick' }} organisers={PAGES} kind={null} />;
  if (screen === 'start' && scene.gate && scene.gate !== 'pick') {
    // The app's own first screens: no organiser page yet, or one whose setup is not finished.
    const org = { id: 'made-up', name: ORG, lifecycle_status: 'draft' };
    return <StartScreen gate={scene.gate === 'none' ? { s: 'none' } : { s: 'blocked', page: org }} organisers={scene.gate === 'none' ? [] : [org]} kind={null} />;
  }
  if (screen === 'start' && (flyer === 'pick' || flyer === 'little')) {
    return (
      <StartFlyer onBack={() => setFlyer(undefined)}>
        <FlyerStart today={TODAY} organiserId={PAGES.find((p) => p.name === pageName)?.id ?? null} pageCount={1} onBlank={() => setFlyer(undefined)} deps={flyerDeps(flyer === 'little')} />
      </StartFlyer>
    );
  }
  if (screen === 'start') {
    const props = {
      value: start, status, onChange: setStart, onFlyer: () => setFlyer('pick'),
      forPage: pageName ? { name: pageName, onChange: () => { setWasFor(undefined); navigate(P3_PATHS.create); } } : undefined, onSignIn: () => setStatus('idle'),
      onBack: () => { if (!isBlank(course)) keep({ key, course, at: at0, server, ahead, page: pageName }); navigate(P3_PATHS.events); },
      left: again.filter((l) => l.key !== key).map((l) => ({ key: l.key, name: leftName(l), line: leftLine(l),
        onThrow: l.server ? undefined : () => { drop(l.key); setAgain(lefts); },
        onOpen: () => { setWasFor(l.page); setKey(l.key); setCourse(l.course); setServer(l.server); setTyped(!!l.ahead); go(l.at); } })),
      stop: scene.stop ? { ...STOPS[scene.stop], onTap: () => navigate(P3_PATHS.events) } : undefined,
      onNext: () => {
        if (start.how !== 'course') { navigate('/drawn-elsewhere'); return; }
        go('name');
      },
    };
    return <StartTile {...props} />;
  }
  if (screen === 'name') {
    return (
      <CourseName {...step} value={course} onChange={change} tried={tried} badPicture={badPicture}
        onPicture={(f) => {
          if (f.size > 10 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(f.type)) { setBadPicture('That photo did not work. Pick a JPEG, PNG or WebP under 10 MB.'); return; }
          setBadPicture(null); change({ cover: URL.createObjectURL(f) });
        }} />
    );
  }
  if (screen === 'dates') return <CourseDates {...step} course={course} now={NOW} tried={tried} check={checkTimes} onChange={(p) => { if ('start' in p || 'end' in p) setCheckTimes(false); change(p); }} />;
  if (screen === 'teacher') return <CourseTeacher {...step} value={course} onChange={change} />;
  if (screen === 'price') return <CoursePrice {...step} course={course} onChange={change} tried={tried} missing={missingFor(course, NOW)} onFix={fix} owner={scene.role !== 'manager'} contact={scene.page !== 'no-contact'} />;
  if (screen === 'look') return <CourseLook {...step} lost={lost} raffle={isFree(course) ? null : course.raffle}><BentoPage key={lookAt} eventId={lookAt ?? ''} occurrenceId={null} /></CourseLook>;
  return (
    <CourseDone course={course} result={result} ahead={ahead} onEvents={() => navigate(P3_PATHS.events)} already={already} raffleFailed={!!scene.raffleFailed && course.raffle} page={pageName} ready={!missingFor(course, NOW).length}
      // The look needs the newest on the site; before that, carry on at the last screen with fields.
      onEdit={() => { const to = firstMissing(course, NOW); go(to === 'look' && !(result === 'draft') ? 'price' : to); }}
      onShare={() => { void navigator.share?.({ title: course.name }).catch(() => undefined); }}
      onSee={() => navigate(`/event/${openPage(course, scene.page, pageName)}`)} />
  );
}

/** My events, cut down to what is new on it: the unfinished course. The Drafts box is the app's own. */
function Drafts() {
  const navigate = useNavigate();
  const [mine, setMine] = useState(lefts);
  const rows = mine.filter((l) => l.server).map((l) => ({ id: l.key, name: leftName(l), lifecycle: 'draft', next: classDates(l.course)[0] ? { date: classDates(l.course)[0] } : null }));
  const phone = mine.filter((l) => !l.server);
  return (
    <main className="p3-main wk"><div className="nb-root" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '0 16px' }}>
      <h2 className="p3-start-title">My events</h2>
      <DraftsBox rows={rows} home={{ organisers: [{ role: 'owner', series: rows.map((r) => ({ id: r.id, name: r.name })) }] }} today={TODAY} pageId={null} onDeleted={(id) => { drop(id); setMine(lefts); }} />
      {phone.length > 0 && <section><p className="wk-head">Not finished yet</p>{phone.map((l) => <CarryOn key={l.key} name={leftName(l)} line={leftLine(l)} onOpen={() => navigate(P3_PATHS.event(l.key))} onThrow={() => { drop(l.key); setMine(lefts); }} />)}</section>}
      <button type="button" className="p3-start-main" onClick={() => navigate(P3_PATHS.create)}>New event</button>
    </div></main>
  );
}

/** A draft opened from My events: the screen it was left on. */
function Resume({ scene }: { scene: Scene }) {
  const id = useLocation().pathname.split('/').pop();
  const l = lefts.find((x) => x.key === id);
  return l ? <Make key={l.key} scene={scene} open={l} /> : <Elsewhere />;
}

function PublicPage() {
  const id = useLocation().pathname.split('/')[2];
  return <BentoPage key={id} eventId={id} occurrenceId={null} />;
}

function Elsewhere() {
  return <p style={{ padding: 24, textAlign: 'center' }}>This tap opens a screen that is already on the site.</p>;
}

export const cases = SCENES.map((s) => ({ id: s.id, label: s.label }));

export function entry(caseId: string): string {
  const s = sceneOf(caseId);
  lefts = s?.left ? [{ ...s.left, key: newKey() }] : [];
  if (s?.screen === 'drafts') return P3_PATHS.events;
  return s?.screen === 'public' ? `/event/${openPage(s.course, s.page)}` : P3_PATHS.create;
}

export function render(caseId: string): ReactNode {
  const scene = sceneOf(caseId);
  if (!scene) return null;
  return (
    <Routes>
      <Route path="/account/p3" element={<SiteFrame><R4Shell /></SiteFrame>}>
        <Route path="create" element={<Make key="new" scene={scene} />} />
        <Route path="events" element={<Drafts />} />
        <Route path="events/:id" element={<Resume scene={scene} />} />
        <Route path="*" element={<Elsewhere />} />
      </Route>
      <Route path="/event/:id" element={<AppChrome><PublicPage /></AppChrome>} />
      <Route path="*" element={<SiteFrame><Elsewhere /></SiteFrame>} />
    </Routes>
  );
}

export default { cases, render, entry };
