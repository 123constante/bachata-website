// MOCKUP ONLY. "Set up next run": the journey, inside the real site header, organiser shell and public page.
import { useState, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteFrame } from '../../shared/Frame';
import { onRpc, onTable } from '../../shared/rpc';
import { AppChrome } from '@/components/AppChrome';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import CoursePreview from '@/modules/organiser/p3/new/course/coursePreview';
import { allDatesOf, emptyDatesCopy, type DateFilter } from '@/modules/organiser/p3/data/dates';
import { classDates, classesWord, clock, dayWords, firstWrong, patternWords, withAdding, type CourseMake, type Status } from '@/modules/organiser/p3/new/course/courseMake';
import { showField } from '@/modules/organiser/p3/new/course/views/showField';
import { NAME, NOW, PAGE, SCENES, TODAY, VENUE, current, fresh, runDates, workspace, type Scene, type Screen } from './data';
import { AllDates, type Foot } from './views/AllDates';
import { FinishedCourse } from './views/FinishedCourse';
import { NextDates } from './views/NextDates';
import { NextPrice } from './views/NextPrice';
import { NextDone, NextLook } from './views/NextCheckDone';
import { NextCourseContext } from './views/NextCourseBox';

onRpc('_my_dancer_profile_id_v1', () => '00000000-0000-4000-9100-000000000001');
onRpc('profile_complete_v1', () => true);
onRpc('organiser_home_v1', () => ({ today: TODAY, organisers: [] }));
onTable('dancer_profiles', () => []);

/** The next run as dancers will read it. A skipped price leaves the old one on the page. */
const asSaved = (n: CourseMake): CourseMake => (n.price.trim() ? n : { ...n, price: current().price, onePrice: current().onePrice });

function footOf(s: Scene, saved: boolean, first: string | undefined): Foot {
  if (s.helper) return {};
  if (saved && first) return { why: `Next run starts ${dayWords(first)}. It is set up.` };
  if (s.lifecycle === 'paused') return { button: true, off: true, why: 'Restart the course first.' };
  if (s.lifecycle === 'draft') return { button: true, off: true, why: 'Put the course live first.' };
  if (s.cap) return { button: true, off: true, why: 'This course already has 30 dates coming. Set up the next run when some have passed.' };
  return { button: true };
}

function Flow({ scene }: { scene: Scene }) {
  const ended = !!scene.ended;
  const [screen, setScreen] = useState<Screen>(scene.screen);
  const [next, setNext] = useState<CourseMake>({ ...fresh(ended), ...scene.next });
  const [status, setStatus] = useState<Status>(scene.status ?? 'idle');
  const [tried, setTried] = useState(!!scene.tried);
  const [saved, setSaved] = useState(!!scene.saved);
  const [reset, setReset] = useState(scene.ruleReset);
  const [filter, setFilter] = useState<DateFilter>(ended ? 'past' : 'coming');
  const change = (p: Partial<CourseMake>) => { setNext((c) => ({ ...c, ...p })); if (status === 'error') setStatus('idle'); };
  const go = (s: Screen) => { setScreen(s); setTried(false); if (status !== 'offline' && status !== 'signedout') setStatus('idle'); scrollTo(0, 0); };
  const dates = classDates(next);
  const oldRun = runDates(ended);
  const after = oldRun[oldRun.length - 1];
  const step = (from: 'dates' | 'price', to: Screen) => () => {
    const filled = withAdding(next, NOW);
    setNext(filled);
    const tooSoon = from === 'dates' && classDates(filled)[0] <= after;
    const wrong = firstWrong(from, filled, NOW, 'next');
    if (wrong || tooSoon) { setTried(true); showField(wrong ?? (filled.pattern === 'picked' ? 'cm-add' : 'cm-first')); return; }
    // A join rule that does not fit the new run is changed, and said.
    const n = classDates(filled).length;
    if (from === 'dates' && filled.late === 'upto' && filled.upTo >= n) {
      setNext({ ...filled, late: 'any' });
      setReset(`The run on now lets people join until class ${filled.upTo}. This run has only ${classesWord(n)}, so it now says: any time. Change it here.`);
    }
    go(to);
  };
  const common = { course_name: NAME, status, failed: scene.failed, onSignIn: () => setStatus('idle') };
  const save = () => { setStatus('saving'); window.setTimeout(() => { setSaved(true); setStatus('idle'); setScreen('done'); }, 700); };
  const price = asSaved(next).price;

  if (screen === 'all') {
    const ws = workspace(scene);
    const view = allDatesOf(ws, TODAY, filter);
    // Each run is numbered on its own (class 1 of 8 again), so the new run is read by itself and added on.
    const added = saved ? allDatesOf(workspace(scene, dates), TODAY, 'coming') : null;
    const shown = added ? { ...view, counts: { ...view.counts, coming: view.counts.coming + added.counts.coming }, rows: filter === 'coming' ? [...view.rows, ...added.rows] : view.rows } : view;
    return (
      <AllDates name={NAME} view={shown} filter={filter} empty={emptyDatesCopy(ws, TODAY, filter)} onFilter={setFilter} onBack={() => undefined}
        foot={footOf(scene, saved, dates[0])} onNext={() => go('dates')} />
    );
  }
  if (screen === 'block') return <FinishedCourse name={NAME} onNext={() => go('dates')} onPast={() => go('all')} />;
  if (screen === 'dates') return <NextDates {...common} course={next} now={NOW} after={after} tried={tried} onChange={change} onBack={() => go(ended ? 'block' : 'all')} onNext={step('dates', 'price')} />;
  if (screen === 'price') return <NextPrice {...common} course={next} tried={tried} oldPrice={current().price} ruleReset={reset} owner contact onChange={change} onBack={() => go('dates')} onNext={step('price', 'look')} />;
  if (screen === 'done') {
    return (
      <NextDone name={NAME} again={scene.again} raffle={next.raffle} onDates={() => go('all')} onSee={() => go('public')}
        lines={[dates.length > 1 ? `${classesWord(dates.length)} \u00b7 ${dayWords(dates[0])} to ${dayWords(dates[dates.length - 1])}` : classesWord(dates.length), [patternWords(next), `${clock(next.start)} to ${clock(next.end)}`].filter(Boolean).join(', '), `\u00a3${price} for the whole course`]} />
    );
  }
  // The public page: the run on now with the box, or (after a finished run) the new run itself.
  const page = ended
    ? <CoursePreview course={asSaved(next)} page={PAGE} venue={VENUE} now={NOW} />
    : <NextCourseContext.Provider value={{ date: dayWords(dates[0]), price }}><CoursePreview course={current()} page={PAGE} venue={VENUE} now={NOW} /></NextCourseContext.Provider>;
  if (screen === 'public') return <AppChrome>{page}</AppChrome>;
  return (
    <NextLook {...common} raffle={next.raffle} onBack={() => go('price')} onNext={save}
      note={ended ? 'Your course goes live again on the same page when you save.' : 'Nothing changes until you save. The run on now stays and the next one is added.'}>
      {page}
    </NextLook>
  );
}

const sceneOf = (id: string) => SCENES.find((s) => s.id === id);

export const cases = SCENES.map((s) => ({ id: s.id, label: s.label }));
export function entry(caseId: string): string {
  return sceneOf(caseId)?.screen === 'public' ? '/event/made-up' : '/account/p3/events/made-up/dates';
}
export function render(caseId: string): ReactNode {
  const scene = sceneOf(caseId);
  if (!scene) return null;
  const flow = <Flow scene={scene} />;
  return (
    <Routes>
      <Route path="/account/p3" element={<SiteFrame><R4Shell /></SiteFrame>}>
        <Route path="*" element={flow} />
      </Route>
      <Route path="*" element={flow} />
    </Routes>
  );
}

export default { cases, render, entry };
