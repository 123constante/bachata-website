// The organiser front door, route /add-events (flags.organiserDoor). Steps, resume, sign-in routing and the ONE final save.
// Nothing reaches the server until "Make my page live"; the answers stay on this phone (doorModel).
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { trackAuthStep } from '@/lib/trackAuthStep';
import { acceptTerms } from '@/lib/termsConsent';
import { londonTodayKey } from '@/lib/londonDate';
import { finishProfileHref } from '@/lib/profileCompletion';
import { WHATSAPP_GET_LISTED_URL } from '@/lib/contactLinks';
import { isPlausibleEmail } from '../shared/emailShape';
import { fetchOrganiserHome, organiserHomeQueryKey } from '../shared/selfServeApi';
import { useVenueOptions } from '../shared/publicVenues';
import { P3_PATHS } from '../p3/shell/paths';
import { getPaidStartPath } from '../p3/tickets/paths';
import { shareText } from '../p3/dash/shareLinks';
import './look.css';
import { Screen, type P } from './screens';
import { SignedOutError, reportDoorProblem, saveSetup, searchTowns, uploadPicture, venueCheck } from './doorApi';
import {
  SETUP_STEPS, WORDS, checkStep, clearStored, doorStorage, firstProblem, isSetupStep, isUnknownRefusal, openStored, proveAgain, readStored, refusalRow, setupPayload, venueLine, writeStored,
  type Answers, type DoorStep, type NearVenue, type Refusal, type RefusalRow, type SetupStep, type Stored,
} from './doorModel';

const BACK: Partial<Record<DoorStep, DoorStep>> = { wa: 'door', email: 'door', code: 'email', name: 'door', photo: 'name', event: 'photo', venue: 'event', flyer: 'venue', pay: 'flyer' };
/** Typing settles for a moment before a search goes out. */
function useSettled(value: string, ms = 300): string {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export default function DoorPage() {
  const { user, authStatus } = useAuth();
  const uid = user?.id ?? null;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const store = useRef(doorStorage());
  const [st, setSt] = useState<Stored | null>(null);
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const [problems, setProblems] = useState<Refusal[]>([]);
  const [busy, setBusy] = useState(false);
  const [near, setNear] = useState<NearVenue[]>([]);
  const [adding, setAdding] = useState(false);
  /** After the save: the live screen, then the "later" screen. The stored answers are gone by then. */
  const [done, setDone] = useState<{ at: 'live' | 'later'; organiserId: string; slug: string; name: string } | null>(null);
  const [shareWord, setShareWord] = useState('Share');
  const saving = useRef(false);
  /** Funnel steps counted in this sitting (`fired` in the stored answers covers a reload). */
  const counted = useRef(new Set<string>());
  const today = londonTodayKey();

  // Open with what this phone holds, for whoever is signed in now (another account starts clean). Runs again when a sign-in lands.
  const authReady = authStatus !== 'resolving';
  useEffect(() => {
    if (!authReady) return;
    setSt((cur) => openStored(cur ?? readStored(store.current), uid));
    setProblems([]);
  }, [authReady, uid]);
  useEffect(() => { if (st && !done) writeStored(store.current, st); }, [st, done]);

  // Who is here: a signed-in person with a page never gets a second set-up. A failed read carries on as "no page" (the server still refuses).
  const home = useQuery({ queryKey: organiserHomeQueryKey(uid ?? undefined), queryFn: fetchOrganiserHome, enabled: !!uid && !done, retry: false });
  const hasPage = !!uid && !done && (home.data?.organisers.length ?? 0) > 0;
  useEffect(() => {
    if (!hasPage) return;
    clearStored(store.current);
    navigate(P3_PATHS.home, { replace: true });
  }, [hasPage, navigate]);

  const a = st?.a;
  const step: DoorStep = st?.step ?? 'door';
  const townQ = useSettled(a?.townText.trim() ?? '');
  const towns = useQuery({ queryKey: ['door-towns', townQ], queryFn: () => searchTowns(townQ), enabled: step === 'name' && townQ.length >= 2, staleTime: 5 * 60 * 1000 });
  const noTownHits = step === 'name' && townQ.length >= 2 && townQ === a?.townText.trim() && towns.isSuccess && towns.data.length === 0;
  const venueQ = a?.venueText ?? '';
  const settledVenueQ = useSettled(venueQ.trim());
  const venues = useQuery({ queryKey: ['door-venues', a?.town?.id ?? null, settledVenueQ], queryFn: () => venueCheck({ city: a?.town?.id, query: settledVenueQ }), enabled: step === 'venue' && !!uid, staleTime: 60 * 1000, retry: (n, e) => !(e instanceof SignedOutError) && n < 2 });
  const options = useVenueOptions();

  // Signed out while the venue list loads: back to the email step, every answer kept, then back to the venues.
  const venuesSignedOut = step === 'venue' && venues.error instanceof SignedOutError;
  useEffect(() => {
    if (!venuesSignedOut) return;
    setDir('back'); setProblems([]); setAdding(false);
    setSt((s) => (s ? proveAgain(s, 'venue', user?.email) : s));
    qc.removeQueries({ queryKey: ['door-venues'] });
  }, [venuesSignedOut, qc, user?.email]);

  // The terms line was shown with the code: record the consent once, when that email is proven (typed code or emailed link).
  useEffect(() => {
    // On the code step itself nothing is proven yet (a person asked to prove the email again is still "signed in" there).
    if (!uid || !st?.sentTo || st.step === 'code' || st.step === 'email' || st.sentTo !== (user?.email ?? '').trim().toLowerCase()) return;
    if (!st.fired.includes('org_code') && !counted.current.has('org_code')) { counted.current.add('org_code'); trackAuthStep({ step: 'org_code', outcome: 'ok' }); }
    setSt((s) => (s ? { ...s, sentTo: '', fired: s.fired.includes('org_code') ? s.fired : [...s.fired, 'org_code'] } : s));
    void acceptTerms();
  }, [uid, user?.email, st?.sentTo, st?.step, st?.fired]);

  if (!st || !a || !authReady || (!!uid && !done && (home.isPending || hasPage))) return <div className="org-door"><Screen id="wait" p={WAIT} /></div>;

  const fire = (name: string) => {
    if (st.fired.includes(name) || counted.current.has(name)) return;
    counted.current.add(name);
    trackAuthStep({ step: name as 'org_live', outcome: 'ok' });
    setSt((s) => (s ? { ...s, fired: [...s.fired, name] } : s));
  };
  const go = (to: DoorStep, back = false, patch: Partial<Stored> = {}) => {
    setDir(back ? 'back' : 'fwd');
    setProblems([]); setNear([]);
    setSt((s) => (s ? { ...s, ...patch, step: to } : s));
  };
  const set = (patch: Partial<Answers>) => {
    const next = { ...a, ...patch };
    setSt((s) => (s ? { ...s, a: { ...s.a, ...patch } } : s));
    // A line stays only while its mistake does: after an edit the phone's own check decides again.
    if (problems.length) setProblems(isSetupStep(step) ? checkStep(step, next, { today, noTownHits }) : []);
    setNear([]);
  };

  /** Signed out, or the email is not proven: the email step, then back to `resume` with every answer kept. */
  const toEmail = (resume: SetupStep, answers: Answers = a) => {
    setDir('back'); setProblems([]); setNear([]); setAdding(false);
    setSt((s) => (s ? proveAgain({ ...s, a: answers }, resume, user?.email) : s));
  };
  /** Where a refusal leads: its step, with every answer kept. */
  const land = (r: Refusal, answers: Answers) => {
    const row = refusalRow(r, answers);
    if (row.step === 'home') { clearStored(store.current); navigate(P3_PATHS.home, { replace: true }); return; }
    if (row.step === 'email') { toEmail(isSetupStep(step) ? step : 'pay', answers); return; }
    if (isUnknownRefusal(r)) reportDoorProblem(r.reason);
    if (r.reason === 'name_taken') setSt((s) => (s ? { ...s, taken: answers.name.trim() } : s));
    if (row.step !== step) { setDir('back'); setSt((s) => (s ? { ...s, step: row.step as SetupStep } : s)); }
    setProblems([r]);
  };
  const save = async (answers: Answers) => {
    if (saving.current) return;
    const first = firstProblem(answers, today);
    if (first) { if (first.step !== step) go(first.step, true); setProblems(first.problems); return; }
    fire('org_pay');
    saving.current = true; setBusy(true); setProblems([]); setNear([]);
    const answer = await saveSetup(st.key, setupPayload(answers));
    saving.current = false; setBusy(false);
    if (answer.kind === 'live') {
      fire('org_live');
      clearStored(store.current);
      setDone({ at: 'live', organiserId: answer.organiserId, slug: answer.slug, name: answer.name || answers.name.trim() });
      void qc.invalidateQueries({ queryKey: organiserHomeQueryKey(uid ?? undefined) });
      return;
    }
    if (answer.kind === 'failed') { reportDoorProblem(answer.code); setProblems([{ reason: 'failed' }]); return; }
    if (answer.refusal.reason === 'venue_nearby' && answer.venues.length) setNear(answer.venues);
    land(answer.refusal, answers);
  };
  const next = () => {
    if (step === 'door') { go(uid ? 'name' : 'email'); return; }
    if (step === 'email') { if (isPlausibleEmail(a.email)) go('code'); else setProblems([{ reason: 'email_invalid' }]); return; }
    if (!isSetupStep(step) || busy) return;
    if (step === 'pay') { void save(a); return; }
    const found = checkStep(step, a, { today, noTownHits });
    if (found.length) { setProblems(found); return; }
    fire(`org_${step}`);
    go(SETUP_STEPS[SETUP_STEPS.indexOf(step) + 1]);
  };
  const pickPicture = async (file: File | undefined) => {
    if (!file || busy || (step !== 'photo' && step !== 'flyer')) return;
    setBusy(true); setProblems([]);
    const r = await uploadPicture(step, file);
    setBusy(false);
    if ('url' in r) set(step === 'photo' ? { photoUrl: r.url } : { flyerUrl: r.url });
    else if (r.problem === 'signed_out') toEmail(step);
    else setProblems([r.problem === 'too_big' ? { reason: 'upload_too_big' } : r.problem === 'second_email' ? { reason: 'signin_doorway_read_only' } : { reason: 'upload_failed', detail: step }]);
  };

  // The lines of this step, each through the one table. The name step also keeps the "taken" line until the name is edited.
  const rows: RefusalRow[] = problems.map((r) => refusalRow(r, a));
  if (step === 'name' && st.taken && st.taken === a.name.trim() && !rows.some((r) => r.line === WORDS.nameTaken)) rows.unshift({ step: 'name', slot: 'name', line: WORDS.nameTaken });
  if (noTownHits && !a.town && !rows.some((r) => r.slot === 'town')) rows.push(refusalRow({ reason: 'city_not_found' }, a));
  const hood = new Map((options.data ?? []).map((v) => [v.id, v.neighbourhood]));
  const list = (venues.data?.venues ?? []).map((v) => ({ id: v.id, name: v.name, line: venueLine(v, hood.get(v.id)) }));
  const pageUrl = done ? `/organisers/${done.slug}` : '';

  const p: P = {
    dir, a, set, rows, busy, today, next,
    back: () => { const to = BACK[step]; if (to) go(to === 'door' && step === 'name' && !uid ? 'code' : to, true); },
    whatsapp: () => { window.open(WHATSAPP_GET_LISTED_URL, '_blank', 'noopener,noreferrer'); go('wa'); },
    signIn: () => go(uid ? 'name' : 'email'),
    code: {
      autoSend: st.sentTo !== a.email.trim().toLowerCase(), sent: st.sentTo === a.email.trim().toLowerCase(),
      onAutoSent: () => setSt((s) => (s ? { ...s, sentTo: s.a.email.trim().toLowerCase() } : s)),
      // A send that failed is no send: the next visit to this step tries again.
      onSend: (failed) => { if (!failed) fire('org_email'); setSt((s) => (s ? { ...s, sentTo: failed ? '' : s.a.email.trim().toLowerCase() } : s)); },
      // A new session lands a moment later and the effect above moves on. The same person proving the email again has no new id to wait for.
      onProven: () => { if (uid) setSt((s) => (s?.step === 'code' ? openStored(s, uid) : s)); },
    },
    towns: a.townText.trim().length >= 2 ? (towns.data ?? []) : [],
    pickTown: (t) => set({ town: t, townText: t.name }),
    pickPicture: (f) => void pickPicture(f),
    venue: {
      q: venueQ, setQ: (venueText) => set({ venueText }), list, noMatch: !!settledVenueQ && settledVenueQ === venueQ.trim() && venues.isSuccess && list.length === 0, adding, setAdding,
      pick: (v) => set({ venue: v }),
      nearby: async (lat, lng) => {
        try { return (await venueCheck({ city: a.town?.id, lat, lng })).nearby; } catch (e) { if (e instanceof SignedOutError) toEmail('venue'); throw e; }
      },
    },
    near,
    useNear: (v) => { const nextA = { ...a, venue: { id: v.id, name: v.name } }; set({ venue: nextA.venue }); void save(nextA); },
    addMine: () => { if (!a.venue || a.venue.id !== null) return; const nextA = { ...a, venue: { ...a.venue, confirm_new: true } }; set({ venue: nextA.venue }); void save(nextA); },
    changeName: () => go('name', true),
    live: {
      shareWord,
      share: () => void shareText(done?.name ?? '', done?.name ?? '', `${window.location.origin}${pageUrl}`).then((how) => { if (how === 'copied') { setShareWord('Link copied'); setTimeout(() => setShareWord('Share'), 2500); } }),
      seePage: () => navigate(pageUrl),
      home: () => setDone((d) => (d ? { ...d, at: 'later' } : d)),
    },
    later: {
      title: done?.name ?? '',
      rows: [
        ['Add a few words and Instagram', 'So dancers know who you are', P3_PATHS.youPage],
        ['Add a helper', 'Someone who can edit with you', P3_PATHS.youTeamAdd],
        ['Make your dancer profile', 'Your own face on the calendar', finishProfileHref(P3_PATHS.home)],
        ...(flags.organiserTicketing && done ? [['Sell tickets here', 'Set up payments', getPaidStartPath(done.organiserId)] as const] : []),
      ],
      open: (to) => navigate(to),
    },
  };
  return <div className="org-door"><Screen id={done ? done.at : step} p={p} /></div>;
}

const nothing = () => {};
/** The shell alone while the door does not know yet who is here: nothing on it answers a tap. */
const WAIT: P = {
  dir: 'fwd', a: { email: '', name: '', townText: '', town: null, photoUrl: '', event: '', date: '', starts: '', ends: '', venueText: '', venue: null, flyerUrl: '', pay: [], link: '', price: '' },
  set: nothing, back: nothing, next: nothing, rows: [], busy: true, today: '', whatsapp: nothing, signIn: nothing,
  code: { autoSend: false, sent: false, onAutoSent: nothing, onSend: nothing, onProven: nothing }, towns: [], pickTown: nothing, pickPicture: nothing,
  venue: { q: '', setQ: nothing, list: [], noMatch: false, adding: false, setAdding: nothing, pick: nothing, nearby: async () => [] },
  near: [], useNear: nothing, addMine: nothing, changeName: nothing,
  live: { shareWord: '', share: nothing, seePage: nothing, home: nothing }, later: { title: '', rows: [], open: nothing },
};
