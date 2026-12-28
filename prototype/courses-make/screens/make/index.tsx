// MOCKUP ONLY. An organiser makes a course: step 1 (three looks), four course screens, the result and the page dancers see,
// inside the real shell, header and footer. Tapping walks the whole journey; each case only says where it starts.
import { useState, type ReactNode } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { onRpc, onTable } from '../../shared/rpc';
import { AppChrome } from '@/components/AppChrome';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { classDates, COUNT_MAX, COUNT_MIN, linkBad, missingFor, priceBad, type CourseMake, type Status, type Step } from './courseMake';
import { SCENES, TEACHERS, TODAY, VENUES, pageAnswer, programmeAnswer, sceneOf, type Scene, type Screen } from './data';
import { StartTile } from './views/StartTile';
import { StartAsk } from './views/StartAsk';
import { StartAfter } from './views/StartAfter';
import type { StartAnswers } from './views/StartParts';
import { CourseName } from './views/CourseName';
import { CourseDates } from './views/CourseDates';
import { CourseTeacher } from './views/CourseTeacher';
import { CoursePrice } from './views/CoursePrice';
import { CourseDone } from './views/CourseDone';

// ---- made-up answers -------------------------------------------------------------------------
let page: { id: string; course: CourseMake; state?: Scene['page'] } | null = null;
let pages = 0;
const openPage = (course: CourseMake, state?: Scene['page']) => { pages += 1; page = { id: `00000000-0000-4000-9300-${String(pages).padStart(12, '0')}`, course, state }; return page.id; };

onRpc('_my_dancer_profile_id_v1', () => '00000000-0000-4000-9100-000000000001');
onRpc('profile_complete_v1', () => true);
onRpc('organiser_home_v1', () => ({ today: TODAY, organisers: [] }));
onRpc('get_organiser_venue_options_v1', () => VENUES);
onRpc('get_public_teachers_list_v1', () => TEACHERS.map((t) => ({ entity_id: t.id, first_name: t.name.split(' ')[0], surname: t.name.split(' ')[1], hide_surname: false, photo_url: null })));
onRpc('organiser_search_people_v1', (a) => TEACHERS.filter((t) => t.name.toLowerCase().includes(String((a as { p_query?: string })?.p_query ?? '').toLowerCase())).map((t) => ({ id: t.id, display_name: t.name })));
onRpc('get_public_people_badges_v1', () => TEACHERS.map((t) => ({ id: t.id, name: t.name, roles: ['teacher'] })));
onRpc('get_nights_going_people_v1', (a) => ((a as { p_occurrence_ids?: string[] })?.p_occurrence_ids ?? []).map((id) => ({ occurrence_id: id, going_count: 0, people: [] })));
onRpc('get_nights_going_v1', (a) => ((a as { p_occurrence_ids?: string[] })?.p_occurrence_ids ?? []).map((id) => ({ occurrence_id: id, going_count: 0, people: [] })));
onRpc('raffle_event_box_v1', () => ({ on: false }));
onTable('dancer_profiles', () => []);
onRpc('event_view_p5', (a) => {
  if (!page) return null;
  if ((a as { p_viewer?: { shape?: string } })?.p_viewer?.shape === 'legacy_compat') return programmeAnswer(page.course);
  if (page.state === 'loading') return new Promise(() => undefined);
  if (page.state === 'error') throw new Error('made-up failure');
  return page.state === 'gone' ? null : pageAnswer(page.id, page.course);
});

// ---- the journey -----------------------------------------------------------------------------
const ORDER: Step[] = ['name', 'dates', 'teacher', 'price'];
const STOPS = {
  limit: { title: 'You have 25 open events. Delete a draft to start a new one.', button: 'See my events' },
  nopage: { title: 'Set up your page first', line: 'Dancers see it on every course you make.', button: 'Set up my page' },
};

function Make({ scene }: { scene: Scene }) {
  const navigate = useNavigate();
  const [screen, setScreen] = useState<Screen>(scene.screen);
  const [course, setCourse] = useState(scene.course);
  const [status, setStatus] = useState<Status>(scene.status ?? 'idle');
  const [start, setStart] = useState<StartAnswers>(scene.start ?? {});
  const [tried, setTried] = useState(!!scene.tried);
  const [badPicture, setBadPicture] = useState<string | null>(scene.badPicture ? 'That picture is over 10 MB. Pick a smaller one. JPEG, PNG or WebP.' : null);
  const [draft, setDraft] = useState(!!scene.draft);
  const change = (p: Partial<CourseMake>) => setCourse((c) => ({ ...c, ...p }));
  const go = (s: Screen) => { setScreen(s); setTried(false); setStatus('idle'); scrollTo(0, 0); };
  const at = ORDER.indexOf(screen as Step);

  const stopsHere = (): boolean => {
    if (screen === 'name') return !course.name.trim();
    if (screen === 'dates') {
      const d = classDates(course);
      return !course.pattern || d.length < COUNT_MIN || d.length > COUNT_MAX || d[0] < TODAY;
    }
    if (screen === 'price') return priceBad(course.price) || priceBad(course.onePrice) || linkBad(course.link);
    return false;
  };
  const save = (then: () => void) => { setStatus('saving'); setTimeout(then, 500); };
  const next = () => {
    if (stopsHere()) { setTried(true); return; }
    if (screen !== 'price') { save(() => go(ORDER[at + 1])); return; }
    if (missingFor(course, TODAY).length) { setTried(true); scrollTo(0, 0); return; }
    save(() => { setDraft(false); go('done'); });
  };
  const later = () => {
    if (screen === 'price' && stopsHere()) { setTried(true); return; }
    save(() => { setDraft(true); go('done'); });
  };
  const step = {
    status, kept: !!course.name, onNext: next, onLater: later, onSignIn: () => setStatus('idle'),
    onBack: () => go(at > 0 ? ORDER[at - 1] : 'start'),
  };

  if (screen === 'start') {
    const isCourse = start.how === 'course' || start.what === 'course';
    const props = {
      value: start, status, onChange: setStart, onFlyer: () => undefined, onBack: () => navigate(P3_PATHS.events),
      stop: scene.stop ? { ...STOPS[scene.stop], onTap: () => navigate(P3_PATHS.events) } : undefined,
      onNext: () => {
        if (!isCourse) { navigate('/drawn-elsewhere'); return; }
        // Look 3 already asked how often, so the dates screen opens with it.
        if (start.how === 'repeats' && start.every) change({ pattern: start.every });
        if (start.how === 'dates') change({ pattern: 'picked' });
        go('name');
      },
    };
    if (scene.look === 'ask') return <StartAsk {...props} />;
    if (scene.look === 'after') return <StartAfter {...props} />;
    return <StartTile {...props} />;
  }
  if (screen === 'name') {
    return (
      <CourseName {...step} value={course} onChange={change} tried={tried} badPicture={badPicture}
        onPicture={(f) => {
          if (f.size > 10 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(f.type)) { setBadPicture('That picture did not work. Pick a JPEG, PNG or WebP under 10 MB.'); return; }
          setBadPicture(null); change({ cover: URL.createObjectURL(f) });
        }} />
    );
  }
  if (screen === 'dates') return <CourseDates {...step} course={course} today={TODAY} tried={tried} typedDate={scene.typedDate} onChange={change} />;
  if (screen === 'teacher') return <CourseTeacher {...step} value={course} onChange={change} />;
  if (screen === 'price') return <CoursePrice {...step} course={course} onChange={change} tried={tried} missing={missingFor(course, TODAY)} onFix={go} />;
  return (
    <CourseDone course={course} draft={draft} onEvents={() => navigate(P3_PATHS.events)} onEdit={() => go('price')}
      onShare={() => { void navigator.share?.({ title: course.name }).catch(() => undefined); }}
      onSee={() => navigate(`/event/${openPage(course)}`)} />
  );
}

function PublicPage() {
  const id = useLocation().pathname.split('/')[2];
  return <BentoPage key={id} eventId={id} />;
}

function Elsewhere() {
  return <p style={{ padding: 24, textAlign: 'center' }}>This tap opens a screen that is already on the site.</p>;
}

export const cases = SCENES.map((s) => ({ id: s.id, label: s.label }));

export function entry(caseId: string): string {
  const s = sceneOf(caseId);
  return s?.screen === 'public' ? `/event/${openPage(s.course, s.page)}` : P3_PATHS.create;
}

export function render(caseId: string): ReactNode {
  const scene = sceneOf(caseId);
  if (!scene) return null;
  return (
    <Routes>
      <Route path="/account/p3" element={<SiteFrame><R4Shell /></SiteFrame>}>
        <Route path="create" element={<Make scene={scene} />} />
        <Route path="*" element={<Elsewhere />} />
      </Route>
      <Route path="/event/:id" element={<AppChrome><PublicPage /></AppChrome>} />
      <Route path="*" element={<SiteFrame><Elsewhere /></SiteFrame>} />
    </Routes>
  );
}

export default { cases, render, entry };
