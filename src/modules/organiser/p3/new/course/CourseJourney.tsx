import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { allItems, parseTree } from '@/modules/organiser/events/programmeSeriesModel';
import { checkFlyerBytes, checkFlyerFile, FLYER_PROBLEM_COPY, FlyerError, reencodeFlyer } from '@/modules/organiser/shared/flyerModel';
import { signInHref } from '@/modules/organiser/shared/publicClaim';
import { useVenueOptions } from '@/modules/organiser/shared/publicVenues';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { captionOf, nightLinkOf, shareText } from '@/modules/organiser/p3/dash/shareLinks';
import { publicEventRefOf } from '@/modules/organiser/p3/data/home';
import { P3_PATHS, p3StartReview } from '@/modules/organiser/p3/shell/paths';
import { useOrganiserChoice } from '@/modules/organiser/switch/useOrganiserChoice';
import { KitLoading, useOnline } from '@/modules/organiser/ui/StateKit';
import { RESULT_COPY, venueOf } from '../model';
import { QUOTA_COPY } from '../serverDraft';
import { forgetStoredDraft } from '../useCreateSave';
import { flyerHandoffFor, flyerCourse, forgetFlyerHandoff } from '../useFlyerRead';
import { canBeDraft, classDates, dayWords, firstMissing, firstWrong, isBlank, isFree, missingFor, withAdding, type CourseMake, type Missing, type Status, type Step } from './courseMake';
import { courseFromWorkspace, type CourseTerms } from './courseSave';
import { courseNow, dropCourse, keepCourse, keptCourses, leftWords, fetchCourseTerms, newCourse, photoText, readCourse, useCourseSave, type KeptCourse, type RaffleFailed, type SaveOutcome } from './useCourseSave';
import { CarryOn, type Block } from './views/parts';
import { showField } from './views/showField';
import { CourseName } from './views/CourseName';
import { CourseDates } from './views/CourseDates';
import { CourseTeacher } from './views/CourseTeacher';
import { CoursePrice } from './views/CoursePrice';
import { CourseLook } from './views/CourseLook';
import { CourseDone, type Result } from './views/CourseDone';

/** The public event page is big, so it loads only when the look opens. */
const CoursePreview = lazyWithRetry(() => import('./coursePreview'));

const ORDER: Step[] = ['name', 'dates', 'teacher', 'price', 'look'];
/** The drawing's own words for a photo that was refused; the rest are the app's. */
const PHOTO_WORDS = {
  ...FLYER_PROBLEM_COPY,
  too_big: 'That photo is over 10 MB. Pick a smaller one. JPEG, PNG or WebP.',
  type: 'That photo did not work. Pick a JPEG, PNG or WebP under 10 MB.',
  not_image: 'That photo did not work. Pick a JPEG, PNG or WebP under 10 MB.',
};
const SAFE = 'Your course is safe on this phone.';
type Refusal = Extract<SaveOutcome, { kind: 'block' }>['block'];
/** The site said no to a save: why, and the one next step. */
const blocks = (org: string): Record<Refusal, Block & { button: string }> => ({
  limit: { title: QUOTA_COPY.open, line: SAFE, button: QUOTA_COPY.deleteLink },
  daily: { title: QUOTA_COPY.daily, line: SAFE, button: 'See my events' },
  rights: { title: `You cannot add events to ${org} any more.`, line: `Ask its owner to make you a manager. ${SAFE}`, button: 'See my events' },
  started: { title: 'The first class has already started.', line: 'Pick a later date, then publish. Nothing was lost.', button: 'Change the dates' },
});

type Screen = Step | 'done';

function Journey({ user, organiser, page, first }: { user: string; organiser: HomeOrganiser; /** Its name, only with more than one page. */ page?: string; first: KeptCourse }) {
  const navigate = useNavigate();
  const here = useLocation();
  const online = useOnline();
  const venues = useVenueOptions();
  const { k, patch, change, save, photoLoose, raffleOff, stored } = useCourseSave(user, organiser, first);
  const { course } = k;
  const now = courseNow();
  const [screen, setScreen] = useState<Screen>(first.at);
  const [state, setState] = useState<'idle' | 'saving' | 'error' | 'signedout'>('idle');
  const [act, setAct] = useState<'next' | 'later'>('next');
  const [tried, setTried] = useState(false);
  const [refused, setRefused] = useState<'draft' | 'publish' | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  /** Any other thing to say above the fields. */
  const [said, setSaid] = useState<Block | null>(null);
  const [lost, setLost] = useState(false);
  const [backIn, setBackIn] = useState(!!first.signIn);
  const [photoSaid, setPhotoSaid] = useState<string | null>(null);
  const [result, setResult] = useState<Result>('live');
  const [done, setDone] = useState<{ already: boolean; raffleFailed: RaffleFailed; unsaved?: boolean; photo?: string }>({ already: false, raffleFailed: null });
  /** Where to scroll after the next draw: a field, or the top (null). A new object each time, so the same field works twice. */
  const [jump, setJump] = useState<{ to: string | null } | null>(null);
  useEffect(() => { if (jump) showField(jump.to); }, [jump]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once: said on this visit only
  useEffect(() => { if (first.signIn) patch({ signIn: false }); }, []);

  const status: Status = state === 'saving' || state === 'signedout' ? state : !online ? 'offline' : state;
  const ahead = k.server && k.typed;
  const at = ORDER.indexOf(screen as Step);
  const clear = () => { setRefused(null); setRefusal(null); setSaid(null); setBackIn(false); setLost(false); };
  const go = (s: Screen, to: string | null = null) => {
    clear();
    setScreen(s);
    setTried(false);
    if (state !== 'signedout') setState('idle');
    if (s !== 'done') patch({ at: s });
    setJump({ to });
  };
  const fix = (m: Missing) => { if (m.step !== screen) go(m.step); setTried(true); setJump({ to: m.field }); };
  /** The tap stops here: say what is wrong and go to it. */
  const stopAt = (to: string | null) => { setTried(true); if (state === 'error') setState('idle'); setJump({ to }); };

  const photoBlock = (words: string): Block => ({ title: 'Your photo is not saved yet.', line: `${words} Everything else is saved.`, button: 'Pick another photo', onTap: () => go('name', 'cm-photo') });
  const leave = (onSite: boolean, photo?: string) => { setDone((d) => ({ ...d, photo })); setResult(onSite ? 'draft' : 'phone'); go('done'); };

  const send = async (tap: 'next' | 'later', publish: boolean, then: () => void) => {
    setAct(tap);
    clear();
    setState('saving');
    const out = await save(publish);
    if (!out) return;
    setState(out.kind === 'signedout' ? 'signedout' : out.kind === 'failed' || out.kind === 'noanswer' || out.kind === 'lost' ? 'error' : 'idle');
    if (out.kind === 'live') {
      setDone(out);
      setResult('live');
      go('done');
    } else if (out.kind === 'saved') { setDone({ already: false, raffleFailed: out.raffleFailed }); then(); }
    else if (out.kind === 'photo') {
      // Finish later: the rest is on the site, and the reason goes with it.
      if (tap === 'later') { setDone({ already: false, raffleFailed: out.raffleFailed }); leave(true, out.words); return; }
      if (!publish) go(ORDER[at + 1]); else setJump({ to: null });
      setSaid(photoBlock(out.words));
    } else if (out.kind === 'lost') setLost(true);
    else if (out.kind === 'block') { setRefusal(out.block); setJump({ to: null }); }
    else if (out.kind === 'profile') {
      setSaid({ title: RESULT_COPY.detailsTitle, line: `Answer a few quick questions so dancers know who runs it. ${SAFE}`, button: 'Answer the questions', onTap: () => navigate(p3StartReview(organiser.id)) });
      setJump({ to: null });
    } else if (out.kind === 'field') {
      if (out.step !== screen) go(out.step, out.field); else setJump({ to: out.field });
      setTried(true);
      if (out.words) setSaid({ title: out.words, line: 'Nothing was lost.' });
    }
  };

  /** A price or link typed wrong is never dropped without a word, whatever screen the tap is on. */
  const wrongPrice = (c: CourseMake): boolean => {
    const field = firstWrong('price', c, now, 'later');
    if (!field) return false;
    if (screen !== 'price') go('price');
    stopAt(field);
    return true;
  };
  const settle = (): CourseMake => {
    const c = withAdding(course, now);
    if (c !== course) change({ picked: c.picked, adding: c.adding });
    return c;
  };
  const next = () => {
    const c = settle();
    const wrong = firstWrong(screen as Step, c, now, 'next');
    if (wrong) { stopAt(wrong); return; }
    const missing = missingFor(c, now);
    if (screen === 'price' && missing.length) { stopAt(null); return; }
    // Left on the look, and something is not right any more (a date has passed since).
    if (screen === 'look' && missing.length) { fix(missing[0]); return; }
    if (screen === 'look' && wrongPrice(c)) return;
    if (screen === 'look') {
      if (status === 'offline') { setRefused('publish'); return; }
      void send('next', true, () => undefined);
      return;
    }
    if (screen === 'price' && status === 'offline') { setRefused('publish'); return; }
    // Before it can be a draft, and with no signal, it is kept on this phone: nothing to wait for.
    if (status === 'offline' || !canBeDraft(c)) { go(ORDER[at + 1]); return; }
    void send('next', false, () => go(ORDER[at + 1]));
  };
  const later = () => {
    const c = settle();
    const wrong = firstWrong(screen as Step, c, now, 'later');
    if (wrong) { stopAt(wrong); return; }
    // Not enough for a draft on the site yet, so "saved" can only mean this phone.
    if (!canBeDraft(c)) { if (stored) leave(false); else setJump({ to: null }); return; }
    if (wrongPrice(c)) return;
    // The site just refused it: asking again would only say the same.
    if (refusal && refusal !== 'started') { leave(k.server && !k.typed); return; }
    if (status === 'offline') { if (k.server && !k.typed) leave(true); else if (refused) leave(false); else setRefused('draft'); return; }
    void send('later', false, () => leave(true));
  };

  const pick = async (file: File) => {
    const problem = checkFlyerFile(file) ?? (await checkFlyerBytes(file));
    if (problem) { setPhotoSaid(PHOTO_WORDS[problem]); return; }
    try {
      const cover = await photoText((await reencodeFlyer(file)).blob);
      setPhotoSaid(null);
      change({ cover });
    } catch (e) { setPhotoSaid(PHOTO_WORDS[e instanceof FlyerError ? e.problem : 'not_image']); }
  };
  const photoNote = photoSaid
    ?? (photoLoose ? 'This photo is too big to keep on this phone. If you close or reload this page, pick it again.'
      : k.coverGone && !course.cover ? 'Your photo was not kept on this phone. Please pick it again.' : null);

  const step = {
    status, act, refused: status === 'offline' ? refused : null, backIn, page,
    saved: isBlank(course) ? null : ahead ? 'ahead' as const : k.server ? 'site' as const : 'phone' as const,
    onNext: next, onLater: later,
    onSignIn: () => { patch({ signIn: true }); navigate(signInHref(`${here.pathname}${here.search}`)); },
    // Going back in the middle of a save would open fields the save knows nothing about.
    onBack: () => { if (state === 'saving') return; if (at > 0) go(ORDER[at - 1]); else navigate(P3_PATHS.createFor(organiser.id)); },
    fromFlyer: k.notes?.[screen as Step],
    block: refusal ? { ...blocks(organiser.name)[refusal], onTap: () => (refusal === 'started' ? go('dates', 'cm-first') : navigate(P3_PATHS.events)) }
      : said ?? (stored || (k.server && !k.typed) ? null : { title: 'This phone cannot keep your course.', line: 'Keep this page open until you save it as a draft or publish it.' }),
  };

  if (screen === 'name') return <CourseName {...step} value={course} onChange={change} tried={tried} badPicture={photoNote} onPicture={(f) => void pick(f)} />;
  if (screen === 'dates') {
    return <CourseDates {...step} course={course} now={now} tried={tried} check={!!k.checkTimes} onChange={(p) => { if ('start' in p || 'end' in p) patch({ checkTimes: false }); change(p); }} />;
  }
  if (screen === 'teacher') return <CourseTeacher {...step} value={course} onChange={change} />;
  // contact: a new course carries no contact button on its page yet, so the screen says what the page will really say.
  if (screen === 'price') return <CoursePrice {...step} course={course} onChange={change} tried={tried} missing={missingFor(course, now)} onFix={fix} owner={organiser.role === 'owner'} contact={false} />;
  if (screen === 'look') {
    return (
      <CourseLook {...step} lost={lost} raffle={isFree(course) ? null : course.raffle}>
        <Suspense fallback={<div style={{ minHeight: 400 }} aria-busy="true" />}>
          <CoursePreview course={course} page={organiser} venue={venues.data?.find((v) => v.id === course.venue?.id) ?? null} now={now} />
        </Suspense>
      </CourseLook>
    );
  }
  // The page list is read again after a publish, and brings the course's short address.
  const row = organiser.series.find((s) => s.id === k.id);
  const ref = (row && publicEventRefOf(row)) || k.id;
  const link = nightLinkOf(window.location.origin, ref) ?? '';
  return (
    <CourseDone course={course} result={result} ahead={ahead} already={done.already} unsaved={done.unsaved} photo={done.photo} raffleFailed={done.raffleFailed === 'on'} page={page} ready={!missingFor(course, now).length}
      onRaffleOff={done.raffleFailed === 'off' ? async () => { if (await raffleOff()) setDone((d) => ({ ...d, raffleFailed: null })); } : undefined}
      onEvents={() => navigate(P3_PATHS.events)}
      // The look needs the newest on the site; before that, carry on at the last screen with fields.
      onEdit={() => { const to = firstMissing(course, now); go(to === 'look' && result !== 'draft' ? 'price' : to); }}
      onShare={() => { const d = classDates(course)[0]; void shareText(course.name.trim(), captionOf(course.name.trim(), d ? dayWords(d) : '', link), link).catch(() => undefined); }}
      onSee={() => navigate(`/event/${encodeURIComponent(ref)}`)} />
  );
}

/** `create?at=course&o=...`: a new course, or (`c`) one kept on this phone. The gates of New event came first. */
export function CourseNew({ organiser, many }: { organiser: HomeOrganiser; many: boolean }) {
  const user = useAuth().user?.id ?? '';
  const [params, setParams] = useSearchParams();
  const c = params.get('c');
  const page = many ? organiser.name : undefined;
  const [first] = useState<KeptCourse>(() => {
    const held = c ? readCourse(user, c) : null;
    const kept = held?.org === organiser.id ? held : null;
    // A key is only for resending an attempt that got no answer.
    if (kept) return kept.last?.done ? { ...kept, last: null } : kept;
    const read = c ? null : flyerCourse();
    return newCourse(organiser.id, page, read ? { course: read.course, notes: read.notes, checkTimes: read.checkTimes, typed: true } : {});
  });
  const known = organiser.series.some((s) => s.id === c);
  const gone = !!c && c !== first.id && known;
  useEffect(() => {
    if (gone) return;
    // A flyer read as a course arrives as `at=form&kind=course`, which only opens this screen while the flyer is held: use the course's own address.
    if (c !== first.id) setParams({ at: 'course', o: organiser.id, c: first.id }, { replace: true });
    const read = flyerCourse();
    if (!read) return;
    forgetStoredDraft();
    forgetFlyerHandoff();
    keepCourse(user, { ...first, touched: Date.now() });
    void photoOf(read.file).then((cover) => {
      const k = readCourse(user, first.id) ?? first;
      if (cover && !k.course.cover) keepCourse(user, { ...k, course: { ...k.course, cover } });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the journey opens
  }, []);
  // The link of a course that is on the site and not on this phone: its own address has it.
  if (gone) return <Navigate to={P3_PATHS.event(c)} replace />;
  return <Journey key={first.id} user={user} organiser={organiser} page={page} first={first} />;
}
const photoOf = (file: File) => reencodeFlyer(file).then((e) => photoText(e.blob)).catch(() => null);

/** A course draft opened by its own address: what the site has, unless this phone has newer changes. */
export function CourseOpen({ ws, other }: { ws: EventWorkspace; /** What anybody else sees (an admin, say). */ other: ReactNode }) {
  const user = useAuth().user?.id ?? '';
  const { home, organisers } = useOrganiserChoice();
  const venues = useVenueOptions();
  // Decided once: newer typing on this phone needs nothing from the site, and a later save must not bring the wait back.
  // Nor does a copy with the draft's own dates (courseFromWorkspace uses its pattern), so it opens without signal.
  const [needTerms] = useState(() => {
    const phone = readCourse(user, ws.series.id);
    if (!phone) return true;
    const dates = [...new Set(ws.dates.filter((d) => d.lifecycle_status !== 'cancelled').map((d) => d.occurrence_date))].sort();
    return !phone.typed && classDates(phone.course).join() !== dates.join();
  });
  const terms = useQuery({ queryKey: ['p3-course-terms', ws.series.id], queryFn: () => fetchCourseTerms(ws.series.id), enabled: needTerms && !!user, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const organiser = organisers.find((o) => ws.organiserIds.includes(o.id));
  if (home.isPending && !home.isPaused) return <KitLoading layout="form" onRetry={() => void home.refetch()} testId="course-loading" />;
  // These screens hold one class with one level: a draft with more in it (made in the admin, say) stays in the editor.
  const items = allItems(parseTree(ws.program));
  if (!organiser || !user || items.length > 1 || items.some((i) => i.levels.length > 1 || i.people.some((p) => p.role !== 'teaching'))) return <>{other}</>;
  if (venues.isPending && !venues.isPaused && ws.series.default_venue_id) return <KitLoading layout="form" onRetry={() => void venues.refetch()} testId="course-loading" />;
  // Without the stored pattern the dates would be read as picked ones, and the next save would keep that.
  if (needTerms && terms.data === undefined) return <KitLoading layout="form" onRetry={() => void terms.refetch()} testId="course-loading" />;
  return <Opened key={ws.series.id} user={user} organiser={organiser} many={organisers.length > 1} ws={ws} venues={venues.data ?? []} terms={terms.data ?? null} />;
}

function Opened({ user, organiser, many, ws, venues, terms }: { terms: CourseTerms | null; user: string; organiser: HomeOrganiser; many: boolean; ws: EventWorkspace; venues: NonNullable<ReturnType<typeof useVenueOptions>['data']> }) {
  const [first] = useState<KeptCourse>(() => {
    const { id } = ws.series;
    const page = many ? organiser.name : undefined;
    const phone = readCourse(user, id);
    const last = phone?.last?.done ? null : phone?.last ?? null;
    if (phone?.typed) return { ...phone, server: true, org: organiser.id, page, last };
    const course = courseFromWorkspace(ws, ws.program, phone?.course ?? null, terms);
    const venue = venues.find((v) => v.id === course.venue?.id);
    if (course.venue) course.venue = venue ? venueOf(venue) : phone?.course.venue?.id === course.venue.id ? phone.course.venue : { ...course.venue, name: 'Your venue' };
    course.raffle = phone?.course.raffle ?? false;
    const to = firstMissing(course, courseNow());
    const k: KeptCourse = { ...newCourse(organiser.id, page), ...phone, id, org: organiser.id, page, course, server: true, typed: false, last, raffleSet: phone?.raffleSet ?? false, at: phone && (phone.at !== 'look' || to === 'look') ? phone.at : to };
    // The first draw reads the phone's record, so what the site said has to be in it.
    keepCourse(user, k);
    return k;
  });
  return <Journey user={user} organiser={organiser} page={first.page} first={first} />;
}

/** Courses of this page that are only on this phone, on My events. */
export function PhoneCourses({ org }: { org: string | null }) {
  const user = useAuth().user?.id;
  const navigate = useNavigate();
  const [, redraw] = useState(0);
  const rows = keptCourses(user, org).filter((k) => !k.server);
  if (!user || !rows.length) return null;
  return (
    <section data-testid="course-phone-rows">
      <p className="wk-head">Not finished yet</p>
      {rows.map((k) => <CarryOn key={k.id} {...leftWords(k)} onOpen={() => navigate(P3_PATHS.createCourse(k.org, k.id))} onThrow={() => { dropCourse(user, k.id); redraw((n) => n + 1); }} />)}
    </section>
  );
}
