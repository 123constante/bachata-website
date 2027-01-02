import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ConsentLine } from '@/components/auth/ConsentLine';
import { ADD_EVENTS_PATH } from '@/lib/accountRouting';
import { londonTodayKey } from '@/lib/londonDate';
import { acceptTerms } from '@/lib/termsConsent';
import { fetchPublicVenuesList } from '@/services/venuePublicService';
import { EmailCodeProof, type CodeProofLook } from '../shared/components/EmailCodeProof';
import { P3_PATHS } from '../p3/shell/paths';
import { deleteDraft } from '../p3/data/deleteDraft';
import { captionOf, nightLinkOf, whatsappHref } from '../p3/dash/shareLinks';
import { FLYER_ACCEPT } from '../shared/flyerModel';
import { invalidatePublicEventCaches } from '../shared/publicCache';
import { fetchOrganiserHome, organiserHomeQueryKey } from '../shared/selfServeApi';
import { loadVenueOptions, type VenueOption } from '../shared/publicVenues';
import { useOnline } from '../ui/StateKit';
import type { Venue } from './answers';
import './course.css';
import { qrLink, shrinkAndKeep } from './photo';
import { COURSE_DRAFT_KEY, dropPhotos, keptPhoto, loadDraft, readDraft, saveDraft, storedDraft, type Slot } from './phoneDraft';
import { discardDraft, saveDetails } from './publishApi';
import { LEVEL_KEY, teachWords, type Todo } from './publishModel';
import { usePublish } from './usePublish';
import { flyerResult, fullLink, linkResult, loadCourseState, postFlyer, postLink, type ReadResult } from './reads';
import { SCREENS, Sheet, saysPublish, type Draft, type Flags, type P } from './screens';
import { LIVE_IDS, isEmpty, isPast, nameCut, newDraft, shown, step, type CourseDraft, type From, type View } from './step';

/**
 * /add-course (flags.courseEveryone): anyone, signed in or not, from "What kind is it?" to a course that is live. screens.tsx
 * draws, step.ts holds the rules, usePublish.ts publishes; this file does the rest: the phone draft, Back, pictures,
 * sign-in, the two reads, and what comes after the course is live.
 */

const PATH = '/add-course';
const READ_TIMEOUT_MS = 90_000;
const VENUE_WAIT_MS = 8000;
const SLOW_MS = 6000;
/** How the person's own row reads where the drawing has a name. */
const ME = 'you';
const LEFT_WORDS: Record<Todo, string> = { pic: 'your page photo', times: 'the changed class times', raffle: 'the raffle' };
const PROVING = ['gate', 'gcode', 'email', 'code'];
const PHONE_FULL = 'This phone is not keeping your answers. Keep this page open until you finish.';
const PHOTO_FULL = 'This phone could not keep your photo. Keep this page open until you finish.';

/** The real code box in this journey's own classes. */
const PROOF_LOOK: CodeProofLook = { box: '', text: 'p3-ob-m', label: 'ce-h', input: 'p3-ob-inp', main: 'p3-ob-btn', resend: 'p3-ob-lnk', bad: 'p3-ob-err' };

const venueLine = (v: VenueOption): string => {
  const parts = [v.address, v.city_name, v.postcode].map((x) => x?.trim()).filter((x): x is string => !!x);
  // an address often ends with its own town and postcode
  return parts.filter((x, i) => !parts.some((y, j) => j < i && y.toLowerCase().includes(x.toLowerCase()))).join(', ') || v.neighbourhood || '';
};
const squash = (s: string) => s.toLowerCase().replace(/\s+/g, '');
/** The venue on the list a typed one may be: the same name, or the same postcode. */
export function nearVenue(venues: readonly VenueOption[], name: string, post: string): VenueOption | null {
  const [n, p] = [squash(name), squash(post)];
  const code = /^[a-z]{1,2}\d[a-z\d]?\d[a-z]{2}$/.test(p) ? p : '';
  return venues.find((v) => !!n && squash(v.name) === n) ?? venues.find((v) => !!code && squash(v.postcode ?? '') === code) ?? null;
}

/**
 * What opens: a reload opens the same screen; a new visit opens the first one, with "Carry on". Half way through the
 * email step (the emailed link opens a new tab) it goes on from there. A read stays a read: the page then finds out whether another tab is still at it.
 */
function open(reload: boolean, carry = false): CourseDraft {
  const kept = loadDraft();
  if (!kept) return newDraft();
  // An untouched draft from when "book first" was picked for the person: nothing is picked until they tap.
  const d = isEmpty(kept) ? { ...kept, a: { ...kept.a, book: '' } } : kept;
  // "Carry on" never publishes by itself: only a reload in the middle of a publish does.
  if (carry && !isEmpty(d) && !PROVING.includes(d.s) && d.s !== 'read') return { ...d, s: 'check', hist: ['type'], chain: false, pub: { ...d.pub, sending: false } };
  if (reload || d.s === 'read' || PROVING.includes(d.s)) return d;
  // Live, with something of it not saved yet: that is shown first.
  return { ...d, s: d.live?.todo.length ? 'live' : 'type', hist: [], chain: false };
}

const READ_LOCK = 'course-everyone-read';
/** Until no tab is reading, and a moment more for its answer to be stored; never longer than a read can take. */
async function othersDone(): Promise<void> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), READ_TIMEOUT_MS + 5000);
  await navigator.locks?.request(READ_LOCK, { signal: stop.signal }, () => undefined).catch(() => undefined);
  clearTimeout(t);
  await new Promise((r) => { setTimeout(r, 300); });
}

/** One read at a time on this phone, other tabs included. Answers null when another tab is reading. */
async function alone<T>(work: () => Promise<T>): Promise<T | null> {
  if (!navigator.locks) return work();
  return navigator.locks.request(READ_LOCK, { ifAvailable: true }, (lock) => (lock ? work() : null)) as Promise<T | null>;
}

/** A picture and its address for the screen. */
interface Pic { blob: Blob; url: string }

/** True once `on` has lasted a while. */
function useSlow(on: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => { clearTimeout(t); setSlow(false); };
  }, [on]);
  return on && slow;
}

export default function CoursePage() {
  const { user, isLoading } = useAuth();
  const online = useOnline();
  const navigate = useNavigate();
  const location = useLocation();
  const moved = useNavigationType();
  const client = useQueryClient();
  const today = londonTodayKey();
  const depth = (location.state as { ce?: number } | null)?.ce;
  const carry = (location.state as { carry?: boolean } | null)?.carry === true;

  const [v, setV] = useState<View>(() => ({ d: open(depth !== undefined, carry), sheet: '', one: '' }));
  const { d } = v;
  const now = useRef(v);
  const [kept, setKept] = useState(true);
  const [photoKept, setPhotoKept] = useState(true);
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState('');
  const [photos, setPhotos] = useState<Record<Slot, Pic | null>>({ flyer: null, own: null, page: null });
  const pics = useRef(photos);
  const flyerInput = useRef<HTMLInputElement>(null);
  const ownInput = useRef<HTMLInputElement>(null);
  const pageInput = useRef<HTMLInputElement>(null);
  /** A publish is on its way: its answers must not be changed under it. */
  const publishing = useRef<{ current: boolean }>({ current: false });
  const run = useRef<AbortController | null>(null);
  /** The stored text this tab knows. Anything else there was written by another tab, later. */
  const seen = useRef(storedDraft());

  // ---- the draft: every change goes to the phone at once, so nothing waits for a timer that a closed tab would skip
  const change = useCallback((next: View) => {
    const was = now.current;
    if (next === was) return;
    now.current = next;
    setV(next);
    if (next.d !== was.d) { setKept(saveDraft(next.d)); seen.current = storedDraft(); }
  }, []);
  const act = useCallback((a: string, val?: unknown) => change(step(now.current, a, val)), [change]);

  const showPhoto = useCallback((slot: Slot, photo: Blob | null) => {
    const was = pics.current[slot];
    if (was) URL.revokeObjectURL(was.url);
    pics.current = { ...pics.current, [slot]: photo && { blob: photo, url: URL.createObjectURL(photo) } };
    setPhotos(pics.current);
  }, []);
  useEffect(() => () => { Object.values(pics.current).forEach((x) => { if (x) URL.revokeObjectURL(x.url); }); }, []);
  /** The picture from the phone after a reload. Gone from there (storage cleared) = the photo line asks for it again. */
  const slot = d.photoFrom;
  useEffect(() => {
    if (!slot || pics.current[slot]) return;
    void keptPhoto(slot).then(async (first) => {
      const photo = first === undefined ? await keptPhoto(slot) : first;
      if (pics.current[slot]) return;
      if (photo) showPhoto(slot, photo);
      else if (photo === undefined) setPhotoKept(false); // the phone will not say: the answer stays, and the screen warns
      else if (now.current.d.photoFrom === slot && now.current.d.a.photo) act('photo', false);
    });
  }, [slot, act, showPhoto]);

  // The same for the page photo of a new person.
  const picSet = d.a.pic;
  useEffect(() => {
    if (!picSet || pics.current.page) return;
    void keptPhoto('page').then((photo) => {
      if (pics.current.page) return;
      if (photo) showPhoto('page', photo); else if (photo === null && now.current.d.a.pic) act('pic', false);
    });
  }, [picSet, act, showPhoto]);

  /** Takes over what another tab stored since this one last looked. */
  const follow = useCallback(() => {
    if (publishing.current.current) return;
    const text = storedDraft();
    if (text === seen.current) return;
    seen.current = text;
    now.current = { d: readDraft(text) ?? newDraft(), sheet: '', one: '' };
    setV(now.current);
    if (now.current.d.s === 'read' && !now.current.d.stop && !run.current) void settleRef.current();
  }, []);
  /** On the reading screen with no read of its own: another tab's answer, or, with none coming, "Try again". Nothing is sent. */
  const settle = useCallback(async () => {
    await othersDone();
    if (run.current) return;
    follow();
    const { s, stop } = now.current.d;
    if (s === 'read' && !stop) act('stopped', { stop: 'err', fill: {}, oldDates: false });
  }, [act, follow]);
  const settleRef = useRef(settle);

  // Another tab (the emailed link) went further with this course: a tab that is only waiting follows it.
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key !== COURSE_DRAFT_KEY || run.current) return;
      if (!document.hidden && ![...PROVING, 'read'].includes(now.current.d.s)) return;
      follow();
    };
    // A sleeping tab misses the event: it looks again when it is back on screen.
    const awake = () => { if (!document.hidden && !run.current) follow(); };
    window.addEventListener('storage', on);
    window.addEventListener('pageshow', awake);
    document.addEventListener('visibilitychange', awake);
    if (now.current.d.s === 'read' && !now.current.d.stop) void settle();
    return () => { window.removeEventListener('storage', on); window.removeEventListener('pageshow', awake); document.removeEventListener('visibilitychange', awake); };
  }, [follow, settle]);

  // ---- Back: one screen for the phone's own Back and for the arrow
  const spot = useRef(depth ?? 0);
  const opened = useRef('');
  useEffect(() => {
    if (depth === undefined) {
      // "Add event" tapped while this page is open: the first screen again, with "Carry on".
      if (opened.current && opened.current !== location.key && !publishing.current.current) { spot.current = 0; change({ d: open(false), sheet: '', one: '' }); }
      navigate(PATH, { replace: true, state: { ce: 0 } });
    }
    opened.current = location.key;
  }, [depth, navigate, location.key, change]);
  useEffect(() => {
    if (moved !== 'POP' || depth === undefined || depth === spot.current) return;
    const back = depth < spot.current;
    spot.current = depth;
    if (!back) return;
    if (now.current.sheet) act('shut');
    if (now.current.d.hist.length) act('back'); else navigate('/', { replace: true });
  }, [location.key, moved, depth, act, navigate]);
  /** A tap that opens a new screen is a new step for the phone's Back. */
  const go = useCallback((a: string, val?: unknown) => {
    const was = now.current.d;
    act(a, val);
    const is = now.current.d;
    if (is.s === was.s || is.hist.length <= was.hist.length) return;
    spot.current += 1;
    navigate(PATH, { state: { ce: spot.current } });
  }, [act, navigate]);
  const back = () => {
    if (spot.current > 0) navigate(-1);
    else if (now.current.d.hist.length) act('back');
    else navigate('/');
  };
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    setProblem('');
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('.ce-frame .p3-ob-t')?.focus({ preventScroll: true });
  }, [d.s]);

  // ---- what the server says
  const who = user?.id ?? null;
  const signedIn = useRef(!!who);
  useEffect(() => { signedIn.current = !!who; }, [who]);
  const state = useQuery({ queryKey: ['course-everyone-state', who], queryFn: loadCourseState, enabled: !!who, retry: 1, staleTime: 60_000 });
  const venueQuery = useMemo(() => ({
    queryKey: ['course-everyone-venues', who], staleTime: 10 * 60_000, retry: 1,
    queryFn: () => (who ? loadVenueOptions() : fetchPublicVenuesList()) as Promise<VenueOption[]>,
  }), [who]);
  const { busy, going, said, near: nearNow, barred, badMail, stuck, why, lock, publish, named, join, same, keep, finish, clearNear } = usePublish({ now, seen: d, act, go, photo: useCallback((x: Slot) => pics.current[x]?.blob ?? null, []), who });
  // The venue question lives only as long as its sheet (the phone\u2019s Back shuts it too), so a later venue never inherits it.
  useEffect(() => { if (!v.sheet) clearNear(); }, [v.sheet, clearNear]);
  useEffect(() => { publishing.current = lock; }, [lock]);
  // The pages somebody runs: whose drafts these are, and what a manager may not do.
  const onPages = !!who && ['check', 'drafts', 'events', 'pick'].includes(d.s) && (state.data?.pages ?? 0) > 0;
  const home = useQuery({ queryKey: organiserHomeQueryKey(who ?? undefined), queryFn: fetchOrganiserHome, enabled: onPages, retry: 1, staleTime: 60_000 });
  const onVenue = d.s === 'venue' || d.s === 'addvenue';
  const venues = useQuery({ ...venueQuery, enabled: onVenue && !isLoading });
  const list = useMemo<Venue[]>(() => (venues.data ?? []).map((x) => ({ id: x.id, name: x.name, line: venueLine(x) })), [venues.data]);

  // ---- reading. Leaving the screen stops it, and its late answer is dropped.
  useEffect(() => {
    if (d.s !== 'read') { run.current?.abort(); run.current = null; }
  }, [d.s]);
  useEffect(() => () => { run.current?.abort(); run.current = null; }, []);

  const read = useCallback(async () => {
    if (run.current) return; // one read at a time
    follow();
    if (now.current.d.s !== 'read') return; // another tab has read it already
    const ctl = new AbortController();
    run.current = ctl;
    act('again');
    const { from, a } = now.current.d;
    const stop = setTimeout(() => ctl.abort(), READ_TIMEOUT_MS);
    const work = async (): Promise<ReadResult> => {
      const known = Promise.race([
        client.fetchQuery(venueQuery).catch(() => [] as VenueOption[]),
        new Promise<VenueOption[]>((r) => { setTimeout(() => r([]), VENUE_WAIT_MS); }),
      ]);
      if (from === 'link') {
        const url = fullLink(a.url);
        const got = await postLink(url, ctl.signal);
        return linkResult(got, url, await known, today);
      }
      const photo = pics.current.flyer?.blob ?? (await keptPhoto('flyer'));
      if (!photo) return { kind: 'stopped', stop: 'err', fill: {}, oldDates: false };
      if (!pics.current.flyer) showPhoto('flyer', photo); // after a reload
      const got = await postFlyer(photo, today, ctl.signal);
      return flyerResult(got, await known, today);
    };
    const out = await alone(work).catch((): ReadResult => ({ kind: 'stopped', stop: 'err', fill: {}, oldDates: false }));
    clearTimeout(stop);
    if (run.current !== ctl) return;
    run.current = null;
    if (!out) { void settle(); return; } // another tab is reading: this one follows it
    follow(); // typed in another tab meanwhile: that stays, and this answer is dropped
    if (out.kind === 'found') act('found', out);
    else if (out.kind === 'stopped') act('stopped', out);
    else if (signedIn.current) act('stopped', { stop: 'err', fill: {}, oldDates: false }); // the session is being renewed
    else act('signin');
  }, [act, client, follow, settle, showPhoto, today, venueQuery]);
  /** Signed in: read. Signed out: the email first. */
  const begin = useCallback((from: Exclude<From, ''>) => {
    if (run.current) return;
    go('begin', { to: signedIn.current ? 'read' : 'gate', from });
    if (signedIn.current) void read();
  }, [go, read]);
  const proven = useCallback(() => {
    follow();
    const { s } = now.current.d;
    if (!PROVING.includes(s)) return;
    signedIn.current = true;
    if (s === 'email' || s === 'code') { act('proven'); void publish(false); return; } // the code screen said Next
    act('authed');
    if (!isEmpty(now.current.d)) void keep();
    void read();
  }, [act, follow, keep, publish, read]);
  // Signed in some other way while the email step is open (the emailed link in another tab). The code box finishes by
  // itself, so it gets a moment first: it may still be moving the session to the person's main account.
  useEffect(() => {
    if (!who || !PROVING.includes(d.s) || barred.current === who) return undefined;
    const t = setTimeout(() => {
      if (now.current.d.sentTo) void acceptTerms(); // the emailed link agrees to the same line
      proven();
    }, d.s === 'gcode' || d.s === 'code' ? 3000 : 0);
    return () => clearTimeout(t);
  }, [who, d.s, proven, barred]);

  // ---- pictures
  const pick = async (to: Slot, input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = ''; // the same picture can be picked again
    if (!file || picking) return;
    setPicking(true);
    setProblem('');
    const screen = now.current.d.s;
    const [link, got] = await Promise.all([to === 'flyer' ? qrLink(file) : '', shrinkAndKeep(to, file)]);
    setPicking(false);
    if ('problem' in got) { setProblem(got.problem); return; }
    showPhoto(to, got.photo);
    setPhotoKept(got.kept);
    if (to === 'page') { act('pic', true); return; }
    if (to === 'own') { act('photo', true); return; }
    act('flyer', link ? { link, pay: ['Booking link'] } : {});
    // gone to another screen meanwhile: the photo is kept and nothing is read
    if (now.current.d.s === screen) begin('flyer');
  };

  const near = useMemo(() => (d.s === 'addvenue' ? nearVenue(venues.data ?? [], d.a.vname, d.a.vpost) : null), [d.s, d.a.vname, d.a.vpost, venues.data]);
  const nearOne = nearNow ?? (near && { id: near.id, name: near.name, line: venueLine(near) });

  // ---- once the course is live
  const { live } = d;
  const link = live ? nightLinkOf(window.location.origin, live.eventId) ?? '' : '';
  const [noCopy, setNoCopy] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingNow = useRef(false);
  const [detail, setDetail] = useState<{ on: string; words: string; again: string } | null>(null);
  const liveId = live?.seriesId;
  // Its pictures are on the site now: the next course starts without them.
  useEffect(() => {
    if (!liveId || !isEmpty(now.current.d)) return;
    void dropPhotos();
    (['flyer', 'own', 'page'] as const).forEach((x) => { if (pics.current[x]) showPhoto(x, null); });
  }, [liveId, showPhoto]);
  /** Save on the level or the teacher screen. Nothing changed = nothing sent. */
  const saveDetail = async (other = false) => {
    const { s, live: l } = now.current.d;
    if (!l || savingNow.current) return;
    const [on, key] = [s, l.seriesId];
    const { level, teachers } = l.a;
    if (l.was && l.was.level === level && l.was.teachers.join() === teachers.join()) { back(); return; }
    savingNow.current = true;
    setSaving(true);
    setDetail(null);
    act('shut');
    const teach = teachers.includes(ME);
    const r = await saveDetails(key, on === 'level' ? { level_keys: level ? [LEVEL_KEY[level]] : [] } : { i_teach: teach, ...(other ? { not_the_listed_teacher: true } : {}) });
    savingNow.current = false;
    setSaving(false);
    if (now.current.d.live?.seriesId !== key) return;
    if (r.ok) {
      invalidatePublicEventCaches(client);
      act('saved', on === 'level' ? { level } : { teachers });
      if (now.current.d.s === on) back();
    } else if (now.current.d.s !== on) return;
    else if (r.reason === 'possible_duplicate') act('sheet', 'twin');
    else setDetail({ on, words: teachWords(r.reason), again: ['profile_incomplete', 'dancer_profile_needed'].includes(r.reason) ? 'profile' : '' });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setNoCopy(false); act('sheet', 'copied'); } catch { setNoCopy(true); }
  };
  const drop = async (id: string) => {
    act('shut');
    const r = await deleteDraft(client, id);
    if (!r.ok) setDetail({ on: 'drafts', words: r.message.replace(/event/g, 'course'), again: '' });
  };

  const send: P['send'] = (a, val) => {
    if (lock.current && !['back', 'home'].includes(a)) return; // what is being published stays as it was sent
    if (savingNow.current && !['back', 'home'].includes(a)) return;
    switch (a) {
      // ---- publishing
      case 'golive': void publish(true); return;
      case 'pagenext': void named(); return;
      case 'join': void join(); return;
      case 'pic': if (!picking) pageInput.current?.click(); return;
      case 'shut': clearNear(); act('shut'); return;
      case 'addmine': if (nearNow) { same(false); return; } go(a); return;
      // ---- the live course
      case 'keep': void saveDetail(); return;
      case 'nottwin': void saveDetail(true); return;
      case 'istwin': act('shut'); setDetail({ on: 'teacher', words: 'Message us and we will link that teacher page to you. Your course stays live.', again: '' }); return;
      case 'profile': navigate('/finish-profile'); return;
      case 'finish': void finish(); return;
      // &tab=every: without it the editor opens on the first class date, where the course's name and price do not show
      case 'editor': if (live) navigate(`${P3_PATHS.eventEditor(live.seriesId)}&tab=every`); return;
      case 'edit': // a live course is changed in the organiser app's own editor
        if (live && LIVE_IDS.includes(now.current.d.s)) { navigate(`${P3_PATHS.eventEditor(live.seriesId)}&tab=every`); return; }
        go(a, val); return;
      case 'tab': navigate(val === 'money' ? P3_PATHS.money : P3_PATHS.you); return;
      case 'stripe': navigate(P3_PATHS.money); return;
      case 'booklink': window.open(fullLink(live?.a.link ?? ''), '_blank', 'noopener,noreferrer'); return;
      case 'whatsapp': if (live) window.open(whatsappHref(captionOf(live.a.name, live.a.venue, link)), '_blank', 'noopener,noreferrer'); return;
      case 'copy': void copy(); return;
      // ---- not finished yet
      case 'carry': if (val) navigate(P3_PATHS.event(String(val))); else go('go', 'check'); return;
      case 'go':
        setDetail(null); // an old save error must not meet the person when the screen is opened again
        go(a, val);
        if (val === 'drafts' && signedIn.current && !isEmpty(now.current.d)) void keep();
        return;
      case 'back': back(); return;
      case 'home': navigate('/'); return;
      case 'other': navigate(ADD_EVENTS_PATH, { state: { fromKinds: true } }); return; // the kind is picked: no welcome page
      case 'read':
        if (picking || run.current) return;
        if (val === 'flyer') flyerInput.current?.click(); else begin('link');
        return;
      case 'photo':
        if (picking) return;
        if (val) ownInput.current?.click(); else act('photo', false);
        return;
      case 'retry':
        if (now.current.d.s === 'read') { if (signedIn.current) void read(); else act('signin'); } else if (onVenue) void venues.refetch(); else void state.refetch();
        return;
      case 'usesame': if (nearNow) same(true); else act('usesame', nearOne); return;
      case 'wipe': case 'thrown':
        if (a === 'thrown' && v.one) { void drop(v.one); return; }
        if (a === 'thrown' && signedIn.current) void discardDraft(now.current.d.key);
        void dropPhotos();
        showPhoto('flyer', null); showPhoto('own', null); showPhoto('page', null);
        setPhotoKept(true);
        act(a);
        return;
      case 'publish': void publish(saysPublish(p)); return;
      default: go(a, val);
    }
  };

  const signed = isLoading ? undefined : !!who;
  const pages = state.data?.pages ?? 0;
  const askingState = d.s === 'start' && !!who && state.isPending && online;
  const askingVenues = d.s === 'venue' && !venues.data && !venues.isError && online;
  const slow = useSlow(askingState || askingVenues);
  const past = isPast(d.a, today);
  const orgs = home.data?.organisers ?? [];
  const pageOf = pages === 1 ? orgs[0] : orgs.find((o) => o.id === (d.s === 'events' ? live?.organiserId : d.a.page));
  const phoneRow: Draft[] = isEmpty(d) ? [] : [{ id: '', name: d.a.name || 'No name yet', past }];
  const drafts: Draft[] = [...phoneRow, ...orgs.flatMap((o) => o.series.filter((x) => x.format === 'course' && x.lifecycle_status === 'draft').map((x) => ({ id: x.id, name: x.name, keep: o.role === 'manager' })))];
  const homeAsked = d.s === 'drafts' && !!who && !phoneRow.length;
  const homeWait = homeAsked && online && (state.isPending || (onPages && home.isPending));
  const homeBad = homeAsked && !homeWait && (state.isError || home.isError || (!online && !home.data));
  const f: Flags = {
    signed, pages: d.s === 'check' && !state.data ? undefined : Math.min(2, pages) as Flags['pages'], from: d.from, off: !online, going, cut: nameCut(d),
    load: askingState || askingVenues || homeWait || (picking && d.s === 'start'), slow, busy: d.s === 'photo' ? picking : LIVE_IDS.includes(d.s) ? saving : busy,
    noCopy, err: homeBad ? true : d.s === 'read' ? d.stop === 'err' : d.s === 'venue' && !venues.data && (venues.isError || !online),
    refused: d.s === 'read' && d.stop !== 'err' && d.stop !== 'nothing' ? d.stop : '', empty: d.s === 'read' && d.stop === 'nothing',
    // Reading is off for a person with no page: typing is what is offered. Not known = offered, and the server decides.
    noAccess: (d.s === 'start' && !!state.data && !state.data.readsOn && pages === 0)
      || (d.s === 'check' && pages === 1 && !state.data?.list[0].live) || (d.s === 'email' && badMail !== null && badMail === d.a.me.trim()),
    manager: pageOf?.role === 'manager', surname: d.s === 'page' && !!d.pub.taken && d.pub.taken === d.a.pname.trim(),
    past: ['check', 'many', 'drafts'].includes(d.s) ? past : d.s === 'first' && d.oldDates && !d.a.start,
  };
  const mail = d.a.me.trim();
  const onLive = !!live && LIVE_IDS.includes(d.s);
  const told = detail?.on === d.s ? detail : null;
  const leftOver = d.s === 'live' && stuck.length ? `Your course is live, but this did not save: ${stuck.map((t) => LEFT_WORDS[t]).join(', ')}.${why ? ` ${why}` : ''}` : '';
  const p: P = {
    a: shown(d), f, chain: d.chain, sheet: v.sheet, one: v.one, note: '', published: onLive, live: onLive, send, today,
    lists: {
      venues: list, people: [], drafts, link: link.replace(/^https?:\/\//, ''),
      pages: (state.data?.list ?? []).map((x) => ({ id: x.id, name: x.name, kind: x.live ? 'Organiser page' : 'Organiser page \u00b7 blocked' })),
    },
    said: leftOver || told?.words || said, again: leftOver ? 'finish' : told?.again, soloTeach: true, meName: ME, pagePhotoUrl: photos.page?.url, pageName: pageOf?.name,
    near: nearOne, photoUrl: onLive ? live.cover || undefined : d.photoFrom ? photos[d.photoFrom]?.url : undefined, flyerUrl: photos.flyer?.url, kept: !isEmpty(d),
    notKept: kept ? (photoKept ? '' : PHOTO_FULL) : PHONE_FULL, problem,
    consent: <ConsentLine lead="By going on you agree to our" />,
    proof: (d.s === 'gcode' || d.s === 'code') && (
      <EmailCodeProof
        key={mail} email={mail} createUser door="add_course" returnTo={PATH} look={PROOF_LOOK} onProven={() => { void acceptTerms(); proven(); }}
        alreadySent={d.sentTo === mail} autoSend={d.sentTo !== mail} onAutoSent={() => act('sent', mail)}
        onSendFailed={(failed) => { if (failed) act('sent', ''); }}
      />
    ),
  };
  const Screen = SCREENS[d.s];
  return (
    <>
      <Screen {...p} />
      {v.sheet && <Sheet p={p} />}
      <input ref={flyerInput} type="file" accept={FLYER_ACCEPT} hidden aria-hidden="true" tabIndex={-1} data-testid="course-flyer-file" onChange={(e) => void pick('flyer', e.currentTarget)} />
      <input ref={ownInput} type="file" accept={FLYER_ACCEPT} hidden aria-hidden="true" tabIndex={-1} data-testid="course-photo-file" onChange={(e) => void pick('own', e.currentTarget)} />
      <input ref={pageInput} type="file" accept={FLYER_ACCEPT} hidden aria-hidden="true" tabIndex={-1} data-testid="course-page-file" onChange={(e) => void pick('page', e.currentTarget)} />
    </>
  );
}
