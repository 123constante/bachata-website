// The organiser front door, route /add-events (flags.organiserDoor). Steps, resume, sign-in routing and the ONE final save.
// Nothing reaches the server until "Make my page live"; the answers stay on this phone (doorModel).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { trackAuthStep } from '@/lib/trackAuthStep';
import { acceptTerms } from '@/lib/termsConsent';
import { claimOrganisersAtSignIn, stashClaimNotice } from '@/lib/claimMyOrganisers';
import { dateKeyInTz, londonTodayKey } from '@/lib/londonDate';
import { finishProfileHref } from '@/lib/profileCompletion';
import { WHATSAPP_GET_LISTED_URL } from '@/lib/contactLinks';
import { isPlausibleEmail } from '../shared/emailShape';
import { claimOrganiser, fetchClaimHints, fetchMyAccessRequests, fetchNameMatches, fetchOrganiserHome, organiserHomeQueryKey, requestOrganiserAccess } from '../shared/selfServeApi';
import { isMailboxProvenToken } from '../shared/sessionProof';
import { useVenueOptions } from '../shared/publicVenues';
import { currencyOfCountry, currencyTyped } from '../shared/currencies';
import { isTownLimited, useSettled, useTowns, whereOf, whereOfTown } from '../shared/towns';
import { P3_PATHS } from '../p3/shell/paths';
import { getPaidStartPath } from '../p3/tickets/paths';
import { shareText } from '../p3/dash/shareLinks';
import './look.css';
import { Screen, type P } from './screens';
import { SignedOutError, reportDoorProblem, saveSetup, uploadPicture, venueCheck } from './doorApi';
import { NOTE_MIN, accessLine, accessTurn, raisedReason, type AskedFrom } from './accessWords';
import {
  SETUP_STEPS, WORDS, checkStep, clearStored, doorStorage, firstProblem, isSetupStep, isUnknownRefusal, justProven, matchScreen, mustProveAgain, notMeKey, openStored, priceCurrency, proveAgain, readStored, refusalRow, setupPayload, venueLine, withOpenRequests, writeStored,
  type Answers, type DoorStep, type DoorVenue, type KeptStep, type NearVenue, type Refusal, type RefusalRow, type SetupStep, type Stored,
} from './doorModel';

const BACK: Partial<Record<DoorStep, DoorStep>> = { wa: 'door', email: 'door', code: 'email', name: 'door', match: 'name', managed: 'name', who: 'match', photo: 'name', event: 'photo', venue: 'event', flyer: 'venue', pay: 'flyer' };

/** The match check must never hold a new organiser up: past this it counts as failed, and they carry on. */
const MATCH_WAIT_MS = 8000;
const inTime = <T,>(work: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([work, new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('too_slow')), MATCH_WAIT_MS); })]).finally(() => clearTimeout(timer));
};

export default function DoorPage() {
  const { user, session, authStatus } = useAuth();
  const uid = user?.id ?? null;
  const navigate = useNavigate();
  /** From the kind list of /add-course: straight on without the welcome page, and Back goes to that list. */
  const fromKinds = (useLocation().state as { fromKinds?: boolean } | null)?.fromKinds === true;
  const qc = useQueryClient();
  const store = useRef(doorStorage());
  const [st, setSt] = useState<Stored | null>(null);
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const [problems, setProblems] = useState<Refusal[]>([]);
  const [busy, setBusy] = useState(false);
  const [near, setNear] = useState<NearVenue[]>([]);
  const [adding, setAdding] = useState(false);
  /** The add-venue sheet is open to give the held venue its town (the save answered town_needed). */
  const [townAsk, setTownAsk] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  /** After the save: the live screen, then the "later" screen. The stored answers are gone by then. */
  const [done, setDone] = useState<{ at: 'live' | 'later'; organiserId: string; slug: string; name: string } | null>(null);
  const [shareWord, setShareWord] = useState('Share');
  const saving = useRef(false);
  /** Funnel steps counted in this sitting (`fired` in the stored answers covers a reload). */
  const counted = useRef(new Set<string>());
  // West of London it is still yesterday for a while: the phone's own day counts there. The server checks the day where the venue is.
  const today = [londonTodayKey(), dateKeyInTz(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone)].sort()[0];

  // Open with what this phone holds, for whoever is signed in now (another account starts clean). Runs again when a sign-in lands.
  const authReady = authStatus !== 'resolving';
  const email = user?.email ?? null;
  /** When this sign-in began, only for one that proved the mailbox (a code or an emailed link; never a password). */
  const provenAt = isMailboxProvenToken(session?.access_token) ? (user?.last_sign_in_at ?? null) : null;
  const latest = useRef<Stored | null>(null);
  /** The terms line was shown with the code: count it and record the consent once, when that email is proven. */
  const proven = useCallback((s: Stored | null, byCode = false) => {
    if (!uid || !justProven(s, email) || (!byCode && mustProveAgain(s, provenAt)) || counted.current.has(`terms:${uid}`)) return;
    counted.current.add(`terms:${uid}`);
    if (!s?.fired.includes('org_code') && !counted.current.has('org_code')) { counted.current.add('org_code'); trackAuthStep({ step: 'org_code', outcome: 'ok' }); }
    void acceptTerms();
  }, [uid, email, provenAt]);
  /**
   * The sign-in claim the /auth page runs (pages an admin recorded this email against), before the door decides where the person
   * goes. Someone signed in on arrival already had it: /auth and the emailed link run it themselves. It never throws.
   */
  const arrived = useRef<string | null | undefined>(undefined);
  const [claimedFor, setClaimedFor] = useState<string | null>(null);
  const claimFor = useCallback(async (id: string) => {
    const mine = await claimOrganisersAtSignIn(id);
    if (mine.length) { stashClaimNotice(mine); await qc.invalidateQueries({ queryKey: organiserHomeQueryKey(id) }); }
    setClaimedFor(id);
  }, [qc]);
  const [opened, setOpened] = useState(false);
  if (authReady && !opened) { setOpened(true); setClaimedFor(uid); }
  useEffect(() => {
    if (!authReady) return;
    const before = arrived.current;
    arrived.current = uid;
    if (before !== undefined && before !== uid && uid) void claimFor(uid);
  }, [authReady, uid, claimFor]);
  useEffect(() => {
    if (!authReady) return;
    proven(latest.current ?? readStored(store.current));
    setSt((cur) => {
      const s = openStored(cur ?? readStored(store.current), uid, email, provenAt);
      return fromKinds && s.step === 'door' ? { ...s, step: 'email' } : s;
    });
    setProblems([]);
  }, [authReady, uid, email, provenAt, proven, fromKinds]);
  useEffect(() => {
    latest.current = st;
    if (!st || done) return;
    // An email step nothing was sent from is stored as the start: a later direct visit still opens on the welcome page.
    writeStored(store.current, fromKinds && st.step === 'email' && !st.resume && st.again === null ? { ...st, step: 'door' } : st);
  }, [st, done, fromKinds]);
  /** Signed out, or the email is not proven: the email step, then back to `resume` with every answer kept. */
  const toEmail = (resume: KeptStep) => {
    setDir('back'); setProblems([]); setNear([]); setAdding(false); setTownAsk(false);
    setSt((s) => (s ? proveAgain(s, resume, email, uid ? (user?.last_sign_in_at ?? '') : null) : s));
  };

  // Who is here: a signed-in person with a page never gets a second set-up. A failed read carries on as "no page" (the server still refuses).
  const home = useQuery({ queryKey: organiserHomeQueryKey(uid ?? undefined), queryFn: fetchOrganiserHome, enabled: !!uid && claimedFor === uid && !done, retry: false, networkMode: 'always' });
  const hasPage = !!uid && !done && (home.data?.organisers.length ?? 0) > 0;
  useEffect(() => {
    if (!hasPage) return;
    clearStored(store.current);
    navigate(P3_PATHS.home, { replace: true });
  }, [hasPage, navigate]);

  // A request that still waits for an answer: "We are checking" instead of the name step. Read once per sign-in; a failed read changes nothing.
  const requests = useQuery({ queryKey: ['door-requests', uid], queryFn: fetchMyAccessRequests, enabled: !!uid && claimedFor === uid && !done, retry: false, networkMode: 'always', gcTime: 0 });
  const [requestsFor, setRequestsFor] = useState<string | null>(null);
  const waitingFor = requests.data?.filter((r) => r.status === 'open').map((r) => r.organiserId);
  if (uid && st && !requests.isPending && requestsFor !== uid) {
    setRequestsFor(uid);
    setSt(withOpenRequests(st, waitingFor ?? null));
  }

  const a = st?.a;
  const step: DoorStep = st?.step ?? 'door';
  const townQ = useSettled(a?.townText.trim() ?? '');
  const towns = useTowns(townQ, step === 'name');
  /** No list at all because the search failed: the standard line, and Next searches again. */
  const townsFailed = step === 'name' && !a?.town && townQ.length >= 2 && towns.isError;
  const townsLimited = townsFailed && isTownLimited(towns.error);
  const noTownHits = step === 'name' && townQ.length >= 2 && townQ === a?.townText.trim() && towns.isSuccess && towns.data.length === 0;
  /** The read-only venue check. Signed out: back to the email step, then back to the venues. */
  const checkVenues = (args: Parameters<typeof venueCheck>[0]) => venueCheck(args).catch((e: unknown) => { if (e instanceof SignedOutError) toEmail('venue'); throw e; });
  const venueQ = a?.venueText ?? '';
  const settledVenueQ = useSettled(venueQ.trim());
  const venues = useQuery({ queryKey: ['door-venues', a?.town?.id ?? null, settledVenueQ], queryFn: () => checkVenues({ city: a?.town?.id, query: settledVenueQ }), enabled: step === 'venue' && !!uid, staleTime: 60 * 1000, retry: (n, e) => !(e instanceof SignedOutError) && n < 1, networkMode: 'always' });
  const venuesFailed = step === 'venue' && !a?.venue && venues.isError && !(venues.error instanceof SignedOutError);
  const options = useVenueOptions();
  // A listed venue kept or picked without its country: read it, so the price shows the right currency.
  const listedVenue = a?.venue && !('lat' in a.venue) && !a.venue.country ? a.venue : null;
  const place = useQuery({ queryKey: ['door-venue-place', listedVenue?.id ?? null], queryFn: async () => (await checkVenues({ query: listedVenue?.name })).venues.find((v) => v.id === listedVenue?.id) ?? null, enabled: !!listedVenue && !!uid && (step === 'venue' || step === 'pay'), staleTime: 10 * 60 * 1000, retry: false, networkMode: 'always' });
  const found = place.data;
  // Set during render, like the open requests above: once the country is in, listedVenue is null again.
  if (found?.country && listedVenue?.id === found.id) {
    setSt((s) => (s?.a.venue?.id === found.id ? { ...s, a: { ...s.a, venue: { id: found.id, name: s.a.venue.name, country: found.country ?? undefined, city: found.city_name ?? undefined } } } : s));
  }

  if (!st || !a || !authReady || (!!uid && !done && (claimedFor !== uid || home.isPending || hasPage || requestsFor !== uid))) return <div className="org-door"><Screen id="wait" p={WAIT} /></div>;

  const fire = (name: string) => {
    if (st.fired.includes(name) || counted.current.has(name)) return;
    counted.current.add(name);
    trackAuthStep({ step: name as 'org_live', outcome: 'ok' });
    setSt((s) => (s ? { ...s, fired: [...s.fired, name] } : s));
  };
  const go = (to: DoorStep, back = false, patch: Partial<Stored> = {}) => {
    setDir(back ? 'back' : 'fwd');
    setProblems([]); setNear([]); setTownAsk(false); setMoneyOpen(false);
    setSt((s) => (s ? { ...s, ...patch, step: to } : s));
  };
  const set = (given: Partial<Answers>) => {
    // A currency sign typed in the price box is the person choosing it.
    const typed = given.price ? currencyTyped(given.price, priceCurrency(a)) : null;
    // Once a currency is chosen the box holds the number alone: a sign left in it would contradict the button beside it.
    const patch = typed || given.currency !== undefined ? { ...given, ...(typed ? { currency: typed } : {}), price: (given.price ?? a.price).replace(/\p{Sc}/gu, '').trim() } : given;
    const next = { ...a, ...patch };
    setSt((s) => (s ? { ...s, a: { ...s.a, ...patch } } : s));
    // A line stays only while its mistake does: after an edit the phone's own check decides again.
    if (problems.length) setProblems(isSetupStep(step) ? checkStep(step, next, { today, noTownHits, townsFailed, townsLimited, venuesFailed }) : problems.filter((r) => r.reason === 'note_short' && next.who.trim().length < NOTE_MIN));
    setNear([]);
  };
  // The page list was read before this page existed. It is dropped, not marked stale: the organiser home would act on
  // the old "no page" answer and send the person back to set-up.
  const goHome = () => {
    clearStored(store.current);
    qc.removeQueries({ queryKey: organiserHomeQueryKey(uid ?? undefined) });
    navigate(P3_PATHS.home, { replace: true });
  };

  /** Is there a page with this name already? No match, a failed or a slow check: on to the photo (the final save still refuses a taken name). */
  const findMatch = async () => {
    if (saving.current || !a.town) return;
    saving.current = true; setBusy(true); setProblems([]);
    let to: ReturnType<typeof matchScreen> | 'photo' | 'email' = 'photo';
    let match: Stored['match'] = null;
    try {
      const found = (await inTime(fetchNameMatches(a.name.trim(), a.town.cityId ?? a.town.id))).find((m) => !st.notMe.includes(notMeKey(a.name, m.id)));
      if (found) {
        match = { id: found.id, name: found.name, city: found.city || a.town.name };
        const hint = await inTime(fetchClaimHints([found.id])).then((h) => h.get(found.id), (e: unknown) => { if (raisedReason(e) === 'signed_out') throw e; return null; });
        to = matchScreen(hint, found.claimed);
      }
    } catch (e) { to = raisedReason(e) === 'signed_out' ? 'email' : 'photo'; }
    saving.current = false; setBusy(false);
    // Back, or another name typed while it ran: this answer is about something else now.
    const now = latest.current;
    if (now?.step !== 'name' || now.a.name !== a.name || now.a.town?.id !== a.town.id) return;
    if (to === 'home') goHome();
    else if (to === 'email') toEmail('name');
    else go(to, false, to === 'photo' ? {} : { match });
  };
  /** Send (09), Ask to join (12), Go to my page (14): one call at a time, and typed words stay whatever comes back. */
  const ask = async (from: AskedFrom) => {
    const m = st.match;
    if (saving.current || !m) return;
    if (from === 'who' && a.who.trim().length < NOTE_MIN) { setProblems([{ reason: 'note_short' }]); return; }
    saving.current = true; setBusy(true); setProblems([]);
    let refused: string | null = null;
    try {
      await (from === 'mine' ? claimOrganiser(m.id) : requestOrganiserAccess(m.id, from === 'who' ? a.who : ''));
    } catch (e) { refused = raisedReason(e); }
    saving.current = false; setBusy(false);
    if (refused === null) {
      if (from !== 'mine') { go('waiting'); return; }
      clearStored(store.current);
      setDone({ at: 'later', organiserId: m.id, slug: '', name: m.name });
      qc.removeQueries({ queryKey: organiserHomeQueryKey(uid ?? undefined) });
      return;
    }
    if (latest.current?.step !== from) return;
    const turn = accessTurn(from, refused);
    if ('line' in turn) { if (!turn.known) reportDoorProblem(refused); setProblems([{ reason: refused }]); return; }
    if (turn.to === 'email' || turn.to === 'code') { toEmail(from); if (turn.to === 'code') setSt((s) => (s ? { ...s, step: 'code' } : s)); return; }
    go(turn.to);
  };

  /** Where a refusal leads: its step, with every answer kept. */
  const land = (given: Refusal, answers: Answers) => {
    const r = given.reason === 'town_needed' && !(answers.venue && 'lat' in answers.venue) ? { ...given, detail: 'listed' } : given;
    const row = refusalRow(r, answers);
    if (row.step === 'home') { clearStored(store.current); navigate(P3_PATHS.home, { replace: true }); return; }
    if (row.step === 'email') { toEmail('pay'); return; }
    if (isUnknownRefusal(r) || row.line === WORDS.notMade) reportDoorProblem(r.reason);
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
      qc.removeQueries({ queryKey: organiserHomeQueryKey(uid ?? undefined) });
      return;
    }
    if (answer.kind === 'failed') { reportDoorProblem(answer.code); setProblems([{ reason: 'failed' }]); return; }
    if (answer.refusal.reason === 'venue_nearby') {
      // Nothing to choose from: a question about "these" would point at an empty list.
      if (!answer.venues.length) { reportDoorProblem('venue_nearby_empty'); setProblems([{ reason: 'failed' }]); return; }
      setNear(answer.venues);
    }
    land(answer.refusal, answers);
  };
  const next = () => {
    if (step === 'door') { go(uid ? 'name' : 'email'); return; }
    if (step === 'email') { if (isPlausibleEmail(a.email)) go('code'); else setProblems([{ reason: 'email_invalid' }]); return; }
    if (busy) return;
    if (step === 'match') { go('who'); return; }
    if (step === 'who' || step === 'managed' || step === 'mine') { void ask(step); return; }
    if (!isSetupStep(step)) return;
    if (step === 'pay') { void save(a); return; }
    if (townsFailed) void towns.refetch();
    if (venuesFailed) void venues.refetch();
    const wrong = checkStep(step, a, { today, noTownHits, townsFailed, townsLimited, venuesFailed });
    if (wrong.length) { setProblems(wrong); return; }
    fire(`org_${step}`);
    if (step === 'name') { void findMatch(); return; }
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
  const asking = step === 'who' || step === 'managed' || step === 'mine';
  // The pay step draws the town question itself, with its way to answer.
  const townNeeded = step === 'pay' && problems.some((r) => r.reason === 'town_needed');
  const rows: RefusalRow[] = problems.filter((r) => !(townNeeded && r.reason === 'town_needed')).map((r) => (asking ? { step: 'name', line: accessLine(r.reason) } : refusalRow(r, a)));
  if (step === 'name' && st.taken && st.taken === a.name.trim() && !rows.some((r) => r.line === WORDS.nameTaken)) rows.unshift({ step: 'name', slot: 'name', line: WORDS.nameTaken });
  if (noTownHits && !a.town && !rows.some((r) => r.slot === 'town')) rows.push(refusalRow({ reason: 'city_not_found' }, a));
  if (townsFailed && !rows.some((r) => r.slot === 'town')) rows.push(refusalRow({ reason: townsLimited ? 'town_search_limited' : 'town_search_failed' }));
  if (venuesFailed && !rows.length) rows.push(refusalRow({ reason: 'venue_list_failed' }));
  const hood = new Map((options.data ?? []).map((v) => [v.id, v.neighbourhood]));
  const townWhere = whereOfTown(a.town);
  // Abroad, the server's list goes on to every other country's venues: until something is typed, only the town's own are shown.
  const shown = (venues.data?.venues ?? []).filter((v) => !townWhere?.abroad || !!settledVenueQ || v.in_town);
  const list = shown.map((v) => ({ id: v.id, name: v.name, line: venueLine(v, hood.get(v.id)), where: whereOf({ city: v.city_name, code: v.country, district: v.district }) }));
  const v = a.venue;
  const held = v && 'lat' in v ? v : null;
  const venueWhere = !v ? townWhere : held ? whereOf({ city: held.city_name, code: held.country, pin: held }) : whereOf({ city: (v as { city?: string }).city, code: v.country });
  const money = priceCurrency(a);
  const pickVenue = (x: DoorVenue) => {
    const row = 'lat' in x ? null : venues.data?.venues.find((r) => r.id === x.id);
    // Another venue may be in another country: its own currency again. The same place back from the town question keeps the one chosen.
    set({ venue: row?.country ? { id: row.id, name: row.name, country: row.country, ...(row.city_name ? { city: row.city_name } : {}) } : x, ...(!townAsk && (a.currency || /\p{Sc}/u.test(a.price)) ? { currency: '' } : {}) });
    if (townAsk) { setTownAsk(false); setAdding(false); go('pay'); }
  };
  const pageUrl = done ? `/organisers/${done.slug}` : '';

  const p: P = {
    dir, a, set, rows, busy, today, next,
    back: () => {
      const to = step === 'name' && !uid ? 'code' : BACK[step];
      if (to === 'door' && fromKinds) navigate(-1); else if (to) go(to, true);
    },
    // "We are checking" stays where it is: the hand-off screen's Back would lose it.
    whatsapp: () => { window.open(WHATSAPP_GET_LISTED_URL, '_blank', 'noopener,noreferrer'); if (step !== 'waiting') go('wa'); },
    match: {
      page: st.match,
      notMe: () => { if (!busy) go('name', true, { notMe: st.match ? [...st.notMe, notMeKey(a.name, st.match.id)] : st.notMe }); }, country: townWhere?.abroad ? townWhere.country : undefined,
      helps: asking && problems.some((r) => r.reason === 'already_member'), home: goHome,
    },
    signIn: () => go(uid ? 'name' : 'email'),
    code: {
      autoSend: st.sentTo !== a.email.trim().toLowerCase(), sent: st.sentTo === a.email.trim().toLowerCase(),
      onAutoSent: () => setSt((s) => (s ? { ...s, sentTo: s.a.email.trim().toLowerCase() } : s)),
      // A send that failed is no send: the next visit to this step tries again.
      onSend: (failed) => { if (!failed) fire('org_email'); setSt((s) => (s ? { ...s, sentTo: failed ? '' : s.a.email.trim().toLowerCase() } : s)); },
      // A new session lands a moment later and the effect above moves on. The same person proving the email again has no new id to wait for.
      onProven: () => {
        if (!uid) return;
        proven(latest.current, true);
        setSt((s) => (s?.step === 'code' ? openStored({ ...s, again: null }, uid, email) : s));
        // The same person again: no new account to wait for, but the pages of this email may now be claimable.
        if (claimedFor === uid) void claimFor(uid);
      },
    },
    worldwide: true,
    townUnlisted: !townsFailed && ((noTownHits && !a.town) || problems.some((r) => r.reason === 'city_not_found' || r.reason === 'city_not_uk')),
    currency: money ? { code: money, local: priceCurrency({ ...a, currency: '' }) ?? currencyOfCountry(a.town?.code), open: moneyOpen, toggle: () => setMoneyOpen((o) => !o), pick: (currency) => { set({ currency }); setMoneyOpen(false); } } : undefined,
    askTown: townNeeded && held ? () => { go('venue', true); setTownAsk(true); setAdding(true); } : undefined,
    towns: a.townText.trim().length >= 2 ? (towns.data ?? []) : [],
    pickTown: (t) => set({ town: t, townText: t.name }),
    pickPicture: (f) => void pickPicture(f),
    venue: {
      q: venueQ, setQ: (venueText) => set({ venueText }), list, noMatch: !!settledVenueQ && settledVenueQ === venueQ.trim() && venues.isSuccess && list.length === 0, adding,
      setAdding: (on) => { setAdding(on); if (!on) setTownAsk(false); },
      where: venueWhere, waiting: !venues.isSuccess || settledVenueQ !== venueQ.trim(),
      sheet: townAsk && held
        ? { where: venueWhere ?? { city: held.city_name }, townRefused: true, townSeed: a.town?.city ?? a.town?.name, openDetails: true, initialPlace: { name: held.name, street: held.address, city: held.city_name, postcode: held.postcode, lat: held.lat, lng: held.lng, ...(held.country ? { country: held.country } : {}) } }
        : { where: townWhere },
      pick: pickVenue,
      nearby: async (lat, lng) => (await checkVenues({ city: a.town?.id, lat, lng })).nearby,
    },
    near,
    useNear: (v) => { const nextA = { ...a, venue: { id: v.id, name: v.name, ...(v.country ? { country: v.country } : {}), ...(v.city_name ? { city: v.city_name } : {}) } }; set({ venue: nextA.venue }); void save(nextA); },
    addMine: () => { if (!held) return; const nextA = { ...a, venue: { ...held, confirm_new: true } }; set({ venue: nextA.venue }); void save(nextA); },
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
      open: (to) => navigate(to), home: goHome,
    },
  };
  return <div className="org-door"><Screen id={done ? done.at : step} p={p} /></div>;
}

const nothing = () => {};
/** The shell alone while the door does not know yet who is here: nothing on it answers a tap. */
const WAIT: P = {
  dir: 'fwd', a: { email: '', name: '', townText: '', town: null, photoUrl: '', event: '', date: '', starts: '', ends: '', venueText: '', venue: null, flyerUrl: '', pay: [], link: '', price: '', who: '' },
  set: nothing, back: nothing, next: nothing, rows: [], busy: true, today: '', whatsapp: nothing, signIn: nothing, match: { page: null, notMe: nothing, helps: false, home: nothing },
  code: { autoSend: false, sent: false, onAutoSent: nothing, onSend: nothing, onProven: nothing }, towns: [], pickTown: nothing, pickPicture: nothing,
  venue: { q: '', setQ: nothing, list: [], noMatch: false, adding: false, setAdding: nothing, pick: nothing, nearby: async () => [] },
  near: [], useNear: nothing, addMine: nothing, changeName: nothing,
  live: { shareWord: '', share: nothing, seePage: nothing, home: nothing }, later: { title: '', rows: [], open: nothing, home: nothing },
};
