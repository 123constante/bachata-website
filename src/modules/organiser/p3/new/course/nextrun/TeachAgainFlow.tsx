import { Suspense, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { signInHref } from '@/modules/organiser/shared/publicClaim';
import { useVenueOptions } from '@/modules/organiser/shared/publicVenues';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { publicEventRefOf } from '@/modules/organiser/p3/data/home';
import { kindOfWorkspace } from '@/modules/organiser/p3/data/eventPage';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { useRaffleNights } from '@/modules/organiser/p3/events/raffle/RaffleParts';
import { WorkspaceGate } from '@/modules/organiser/p3/screens/EventPage';
import { P3_PATHS, p3StartReview } from '@/modules/organiser/p3/shell/paths';
import { KitLoading, useOnline } from '@/modules/organiser/ui/StateKit';
import { venueOf } from '../../model';
import { classDates, classesWord, clock, dayWords, firstWrong, isFree, patternWords, timesBad, withAdding, type CourseMake, type Status } from '../courseMake';
import { courseNow } from '../useCourseSave';
import { showField } from '../views/showField';
import { NextDates } from './NextDates';
import { NextPrice } from './NextPrice';
import { NextDone, NextLook } from './NextCheckDone';
import { TEACH, againFoot, courseOnNow, freshAgain, lastClass, mayTeach, overCap, runOnNow, teamPrices } from './teachAgain';
import { useTeachAgain, type AgainStep } from './useTeachAgain';

/** The public event page is big, so it loads only when the look opens. */
const CoursePreview = lazyWithRetry(() => import('../coursePreview'));

/** Kept in the history entry, so a reload of Done still says it is saved. */
interface DoneState { lines: string[]; again: boolean; raffle: boolean }

function Flow({ ws, page, user }: { ws: EventWorkspace; page: HomeOrganiser; user: string }) {
  const { id } = ws.series;
  const navigate = useNavigate();
  const here = useLocation();
  const online = useOnline();
  const venues = useVenueOptions();
  const raffles = useRaffleNights(id);
  const raffle = !!raffles.all?.seriesEnabled;
  const now = courseNow();
  // A plain string: the hook checker cannot keep a memo that depends on a part of `now`.
  const today = String(now.today);
  const venue = venues.data?.find((v) => v.id === ws.series.default_venue_id) ?? null;
  const current = useMemo<CourseMake>(() => {
    const c = courseOnNow(ws, today);
    return { ...c, raffle, venue: venue ? venueOf(venue) : c.venue && { ...c.venue, name: 'Your venue' } };
  }, [ws, today, raffle, venue]);
  const fresh = useMemo(() => freshAgain(current), [current]);
  const { next, at, change, goTo, save } = useTeachAgain(user, id, fresh, ws.series.passes);
  const [state, setState] = useState<'idle' | 'saving' | 'error' | 'signedout'>('idle');
  const [failed, setFailed] = useState<string>();
  const [tried, setTried] = useState(false);
  /** Where to scroll after the next draw. A new object each time, so the same field works twice. */
  const [jump, setJump] = useState<{ to: string | null } | null>(null);
  useEffect(() => { if (jump) showField(jump.to); }, [jump]);

  const after = lastClass(ws);
  const dates = classDates(next);
  const { going } = runOnNow(ws, today);
  const price = next.price.trim() || current.price;
  // The page has one price list, so what is typed here is also what the classes on now will show.
  const priced = next.price.trim() ? { price: next.price, onePrice: next.onePrice } : { price: current.price, onePrice: current.onePrice };
  const shown = useMemo<CourseMake>(() => ({ ...(going ? current : next), price: priced.price, onePrice: priced.onePrice }), [going, current, next, priced.price, priced.onePrice]); // eslint-disable-line react-hooks/exhaustive-deps
  const dateKey = String(dates.join());
  const added = useMemo(() => (going ? dateKey.split(',').filter(Boolean) : []), [going, dateKey]);

  const done = (here.state as { againDone?: DoneState } | null)?.againDone;
  const allDates = () => navigate(P3_PATHS.eventDates(id));
  if (done) {
    const row = page.series.find((s) => s.id === id);
    return <NextDone name={ws.series.name} lines={done.lines} again={done.again} raffle={done.raffle} onDates={allDates} onSee={() => navigate(`/event/${encodeURIComponent((row && publicEventRefOf(row)) || id)}`)} />;
  }
  const foot = againFoot(ws, today, true);
  if (state === 'idle' && (!foot.button || foot.off)) return <Navigate to={P3_PATHS.eventDates(id)} replace />;

  const cap = at === 'dates' && overCap(ws, next, today);
  const status: Status = state === 'saving' || state === 'signedout' ? state : !online ? 'offline' : cap ? 'error' : state;
  const go = (to: AgainStep, field: string | null = null) => { goTo(to); setTried(false); if (state !== 'signedout') setState('idle'); setJump({ to: field }); };
  const typed = (p: Partial<CourseMake>) => { change(p); if (state === 'error') setState('idle'); };

  /** What stops a step, as the id of its field. The times are the course's own: no field here can fix them. */
  const wrongOn = (step: 'dates' | 'price', c: CourseMake): string | null => {
    const timed = c.start && c.end && !timesBad(c) ? c : { ...c, start: '23:58', end: '23:59' };
    const wrong = firstWrong(step, { ...timed, link: '' }, now, 'next');
    if (wrong || step === 'price') return wrong;
    const list = classDates(c);
    return (after && list[0] <= after) || overCap(ws, c, today) ? (c.pattern === 'picked' ? 'cm-add' : 'cm-first') : null;
  };
  const step = (from: 'dates' | 'price', to: AgainStep) => () => {
    const c = withAdding(next, now);
    if (c !== next) change({ picked: c.picked, adding: c.adding });
    const wrong = wrongOn(from, c);
    if (wrong) { setTried(true); setJump({ to: wrong }); return; }
    go(to);
  };

  const send = async () => {
    // Left here for a while: a date may have passed since.
    for (const s of ['dates', 'price'] as const) {
      const wrong = wrongOn(s, next);
      if (wrong) { go(s, wrong); setTried(true); return; }
    }
    if (status === 'offline') return;
    setState('saving');
    const out = await save();
    if (!out) return;
    if (out.kind === 'saved') {
      const n = out.reply.classes ?? dates.length;
      const [first, last] = [out.reply.first_date ?? dates[0], out.reply.last_date ?? dates[dates.length - 1]];
      const lines = [
        `${classesWord(n)} \u00b7 ${dayWords(first)} to ${dayWords(last)}`,
        [patternWords(next), next.start && next.end ? `${clock(next.start)} to ${clock(next.end)}` : null].filter(Boolean).join(', '),
        isFree(next) ? 'Free' : price ? `\u00a3${price} for the whole course` : '',
      ].filter(Boolean);
      const againDone: DoneState = { lines, again: !!out.reply.already_saved, raffle: raffle && !isFree(next) };
      navigate(here.pathname, { replace: true, state: { againDone } });
      scrollTo(0, 0);
    } else if (out.kind === 'say') {
      setFailed(out.words);
      if (out.at !== at) go(out.at, out.field ?? null);
      setState('error');
    } else if (out.kind === 'profile') navigate(p3StartReview(page.id));
    else setState(out.kind === 'signedout' ? 'signedout' : 'idle');
  };

  const common = { course_name: ws.series.name, status, failed: cap ? TEACH.cap : failed, onSignIn: () => navigate(signInHref(`${here.pathname}${here.search}`)) };
  if (at === 'dates') return <NextDates {...common} course={next} now={now} after={after} tried={tried} onChange={typed} onBack={allDates} onNext={step('dates', 'price')} />;
  if (at === 'price') return <NextPrice {...common} locked={teamPrices(ws.series.passes)} course={next} tried={tried} oldPrice={current.price} onNow={going} onChange={typed} onBack={() => go('dates')} onNext={step('price', 'look')} />;
  return (
    <NextLook {...common} raffle={raffle && !isFree(next)} onBack={() => { if (state !== 'saving') go('price'); }} onNext={() => void send()}
      note={ws.series.lifecycle_status === 'ended' ? 'Your course goes live again on the same page when you save.' : 'Nothing changes until you save. These classes stay and the new ones are added.'}>
      {shown.start && shown.end && (
        <Suspense fallback={<div style={{ minHeight: 400 }} aria-busy="true" />}>
          <CoursePreview course={shown} page={page} venue={venue} now={now} nextDates={added} />
        </Suspense>
      )}
    </NextLook>
  );
}

function Known({ ws }: { ws: EventWorkspace }) {
  const user = useAuth().user?.id;
  const home = useP3Home();
  const page = home.data?.organisers.find((o) => ws.organiserIds.includes(o.id) && mayTeach(o));
  if (page && user && kindOfWorkspace(ws) === 'course') return <Flow key={ws.series.id} ws={ws} page={page} user={user} />;
  if (!home.data && !home.isError) return <KitLoading layout="form" onRetry={() => void home.refetch()} testId="again-loading" />;
  // Not a course, or somebody who only helps: All dates says what they can do.
  return <Navigate to={P3_PATHS.eventDates(ws.series.id)} replace />;
}

/** `events/:seriesId/again`: new dates, a price, a look at the page, one save. */
export function TeachAgainFlow() {
  return <WorkspaceGate>{(ws) => <Known ws={ws} />}</WorkspaceGate>;
}
