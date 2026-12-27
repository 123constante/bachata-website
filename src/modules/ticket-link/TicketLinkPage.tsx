import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CardSignInDoor } from '@/components/auth/CardSignInDoor';
import { useAuth } from '@/hooks/useAuth';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { supabase } from '@/integrations/supabase/client';
import { buildSignInHref } from '@/lib/authRouting';
import { DOOR_PATHS, TICKET_CODE_RE } from '@/lib/doorLink';
import { hoursToDoorNight, isDoorNotOpenYet, type DoorNight } from '@/lib/doorNight';
import { flags } from '@/lib/featureFlags';
import { useSetupScreen } from '@/lib/focusMode';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { checkInTicket, fetchDoorList, isSignedOut, SignedOutError, undoCheckIn, type DoorList } from '@/modules/organiser/p3/door/data';
import { DOOR_JOIN_COPY } from '@/modules/organiser/p3/door/join/doorJoinModel';
import { londonClock, undoText, type CheckIn, type DoorResult } from '@/modules/organiser/p3/door/model';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { TicketLinkBar } from './TicketLinkBar';
import { TicketLinkView, type OpenDoor, type TicketLinkState } from './TicketLinkView';

/*
 * /t/:code -- the page a phone's own camera opens from a ticket QR. Opening, reloading or Back only READS;
 * a tap is the only thing that checks a ticket in. Who may do what is the database's call:
 *   the ticket's type is readable -> owner, editor or admin of the organiser that sells it (staff view);
 *   else an open door seat -> helper view; else the public view, which names nothing.
 * A read that FAILS throws and shows Could not load: never "not staff". The code is a door key: never log it.
 */
interface TicketRow { id: string; ticket_type_id: string; occurrence_id: string | null; checked_in_at: string | null }
interface TypeRow { name: string | null; event_series_id: string; occurrence_id: string | null; kind: string | null; admission_class: string | null }
type Access = { kind: 'staff'; ticket: TicketRow; type: TypeRow } | { kind: 'doors'; doors: OpenDoor[] };

const keyDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
/** "Tue 29 December" for a YYYY-MM-DD key. */
const nightWord = (key: string): string => {
  const d = new Date(`${key}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? '' : keyDate.format(d).replace(',', '');
};

type Failure = { message?: string; code?: string };
/** 42501 = nobody is signed in any more (the door reads' own rule); anything else is a load problem. */
const failed = (e: Failure) => (e.code === '42501' ? new SignedOutError() : e);
const db = () => supabase as unknown as { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: Failure | null }> };

async function fetchDoors(): Promise<OpenDoor[]> {
  const { data, error } = await db().rpc('my_door_seats_v1', {});
  if (error) throw failed(error);
  const rows = (data as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(rows)) throw new Error('door_seats_shape');
  const doors = (rows as Record<string, unknown>[]).map((r) => ({
    id: String(r.event_series_id), eventName: String(r.series_name ?? ''), night: nightWord(String(r.occurrence_date)),
  }));
  // The check-in goes to an event, not a night: two seats on one event are one button.
  return doors.filter((d, i) => doors.findIndex((x) => x.id === d.id) === i);
}

async function fetchAccess(code: string): Promise<Access> {
  const t = await supabase.from('tickets').select('id, ticket_type_id, occurrence_id, checked_in_at').eq('qr_token', code).maybeSingle();
  if (t.error) throw failed(t.error);
  if (t.data) {
    const ticket = t.data as unknown as TicketRow;
    const y = await supabase.from('ticket_types').select('name, event_series_id, occurrence_id, kind, admission_class').eq('id', ticket.ticket_type_id).maybeSingle();
    if (y.error) throw failed(y.error);
    if (y.data) return { kind: 'staff', ticket, type: y.data as unknown as TypeRow };
  }
  return { kind: 'doors', doors: await fetchDoors() };
}

/** The event read sends no end times: a night is over 12 hours after its start (a date with no time, when that day ends), unless the server's own list says otherwise. */
const isOver = (n: DoorNight, now: Date): boolean => hoursToDoorNight(n, now) < (n.start ? -12 : -24);

function staffState({ ticket, type }: Extract<Access, { kind: 'staff' }>, list: DoorList, ws: EventWorkspace, now: Date): TicketLinkState {
  const nights = ws.dates
    .map((d): DoorNight & { id: string; runs: boolean } => ({ id: d.id, date: d.occurrence_date, start: d.materialised_start_utc, runs: d.lifecycle_status === 'scheduled' }))
    .sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date));
  const row = list.rows.find((r) => r.ticketId === ticket.id);
  const festival = ws.series.format === 'festival';
  const ownId = ticket.occurrence_id ?? type.occurrence_id;
  const own = nights.find((n) => n.id === ownId);
  // Only the coming night of a ticket without one; a page that holds the newest 100 dates may not reach back to tonight.
  const coming = nights.find((n) => n.runs && !isOver(n, now));
  const night = ownId ? own : coming;
  const facts = { eventName: ws.series.name, night: night ? nightWord(night.date) : '', ticketType: type.name ?? '', buyer: row?.firstName ?? null };
  const base = { kind: 'staff' as const, ticket: facts, doorPath: DOOR_PATHS.seat(type.event_series_id) };

  // A course ticket and a festival pass are checked in night by night: only tonight's list knows.
  const perNight = type.kind === 'course' || (festival && type.admission_class === 'pass');
  const at = londonClock(row?.checkedInAt ?? (perNight ? null : ticket.checked_in_at), now);
  if (at) return { ...base, already: { at } };
  if (!night) return base;

  if (!ownId) {
    const pageMissesTonight = ws.hasMore && nights[0]?.id === night.id;
    const festivalRunning = festival && nights.some((n) => { const h = hoursToDoorNight(n, now); return h <= 0 && h > -5 * 24; });
    return !pageMissesTonight && !festivalRunning && isDoorNotOpenYet(night, now) ? { ...base, notYet: true } : base;
  }
  if (isDoorNotOpenYet(night, now)) {
    const anotherTonight = !row && nights.some((n) => n.runs && n.id !== night.id && !isDoorNotOpenYet(n, now) && !isOver(n, now));
    return anotherTonight ? { ...base, otherNight: true } : { ...base, notYet: true };
  }
  const over = list.result === 'wrong_night' || (list.result === 'ok' && !list.truncated && !festival && isOver(night, now));
  return !row && over ? { ...base, otherNight: true } : base;
}

const WHY = 'After you sign in you come straight back to this ticket.';

export default function TicketLinkPage() {
  useNoindexMeta(true);
  useSetupScreen(); // no site header, section row, footer or photo sheet at the door
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'referrer';
    meta.content = 'no-referrer';
    document.head.appendChild(meta);
    // Removing a referrer meta does not undo it: hand the document back the browser default first (as DoorJoinPage).
    return () => { meta.content = 'strict-origin-when-cross-origin'; meta.remove(); };
  }, []);
  const { code = '' } = useParams<{ code: string }>();
  return <div className="tl-page"><TicketLinkBar /><TicketLink key={code} raw={code} /></div>;
}

function TicketLink({ raw }: { raw: string }) {
  const { user, authStatus, retryAuth } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [expired, setExpired] = useState(false);
  const signedIn = !!user && !user.is_anonymous && !signingIn && !expired;
  const uid = signedIn ? user.id : undefined;
  const authLost = authStatus === 'unavailable' && !user && !signingIn; // unknown, not signed out
  const valid = TICKET_CODE_RE.test(raw);
  const code = raw.toLowerCase();

  // `round` is a fresh read: Try again, Check again and a done Undo all start one. Nothing here is kept between visits.
  const [round, setRound] = useState(0);
  const fresh = { gcTime: 0, staleTime: Infinity, retry: 1, refetchOnWindowFocus: false } as const;
  const access = useQuery({ queryKey: ['ticket-link', uid, code, round], queryFn: () => fetchAccess(code), enabled: valid && !!uid, ...fresh });
  const staff = access.data?.kind === 'staff' ? access.data : null;
  const staffSeries = staff?.type.event_series_id;
  const list = useQuery({ queryKey: ['ticket-link-list', uid, staffSeries, round], queryFn: () => fetchDoorList(staffSeries as string), enabled: !!staffSeries, ...fresh });
  const ws = useEventWorkspace(staffSeries);

  const [answer, setResult] = useState<{ result: DoorResult; checkIn: CheckIn | null; seriesId: string; uid: string | undefined } | null>(null);
  const result = answer && answer.uid === uid ? answer : null; // one person's answer is never shown to the next
  const [checking, setChecking] = useState(false);
  const [undo, setUndo] = useState<{ busy: boolean; note: string | null }>({ busy: false, note: null });
  const [hadDoors, setHadDoors] = useState(false);
  const busy = useRef(false); // a second tap can land before the button is drawn locked

  const checkIn = async (doorId?: string) => {
    const seriesId = staffSeries ?? doorId;
    if (!seriesId || busy.current) return;
    busy.current = true;
    if (!staffSeries) setHadDoors(true);
    setChecking(true);
    setUndo({ busy: false, note: null });
    try {
      const c = await checkInTicket(code, seriesId);
      setResult({ result: c.result, checkIn: c, seriesId, uid });
    } catch (e) {
      if (isSignedOut(e)) { setExpired(true); setResult(null); } else setResult({ result: 'no_signal', checkIn: null, seriesId, uid });
    } finally {
      busy.current = false;
      setChecking(false);
    }
  };

  const reread = () => {
    setResult(null);
    setRound((n) => n + 1);
    if (ws.isError) void ws.refetch();
  };

  const onRetry = () => {
    // No signal: the tap never got an answer, so Try again is that same tap. Everything else only reads again.
    if (authLost) retryAuth();
    else if (result?.result === 'no_signal') void checkIn(result.seriesId);
    else reread();
  };

  const onUndo = async () => {
    if (!staff || !result || busy.current) return;
    busy.current = true;
    setUndo({ busy: true, note: null });
    try {
      const { kind } = await undoCheckIn(staff.ticket.id, result.seriesId);
      if (kind === 'undone' || kind === 'already') { setUndo({ busy: false, note: null }); reread(); }
      else setUndo({ busy: false, note: undoText(kind, result.checkIn?.first_name ?? null) });
    } catch (e) {
      if (isSignedOut(e)) { setExpired(true); setResult(null); }
      // The view's own button is the retry, so not the door bar's "tap Try again".
      else setUndo({ busy: false, note: 'Could not undo. Check the signal, then tap Undo check-in again, or open the door screen.' });
    } finally {
      busy.current = false;
    }
  };

  const doors = access.data?.kind === 'doors' ? access.data.doors : null;

  const stateOf = (): TicketLinkState => {
    const publicView: TicketLinkState = { kind: 'public', signedIn, signInWords: { title: flags.signinDoors ? 'Sign in to check tickets.' : DOOR_JOIN_COPY.signedOut, why: WHY } };
    if (authStatus === 'resolving' && !signingIn) return { kind: 'loading' };
    if (authLost && valid) return { kind: 'load_error' };
    if (!signedIn || !valid) return publicView;
    if (isSignedOut(access.error) || isSignedOut(list.error)) return { ...publicView, signedIn: false };
    if (result && !(checking && result.result === 'no_signal')) {
      return { kind: 'result', result: result.result, checkIn: result.checkIn, doorPath: DOOR_PATHS.seat(result.seriesId), canUndo: !!staff, undoing: undo.busy, undoNote: undo.note };
    }
    if (access.isError) return { kind: 'load_error' };
    if (!access.data) return { kind: 'loading' };
    // A helper whose door has closed since: the page knows them, so it says so. Anyone else without a seat is the public.
    if (doors) return doors.length || hadDoors ? { kind: 'helper', doors, checking } : publicView;
    if (list.isError || (ws.isError && !ws.data && !ws.isFetching)) return { kind: 'load_error' };
    if (!staff || !list.data || !ws.data) return { kind: 'loading' };
    const s = staffState(staff, list.data, ws.data, new Date());
    return s.kind === 'staff' ? { ...s, checking } : s;
  };

  const here = `/t/${encodeURIComponent(raw)}`;
  const signIn = flags.signinDoors
    ? <CardSignInDoor returnTo={here} surface="door_invite" mode="signin" signUpRole={null} onChecking={setSigningIn} />
    : <Link className="tl-btn tl-btn-main" to={buildSignInHref(here)}>Sign in</Link>;
  return <TicketLinkView state={stateOf()} signIn={signIn} onCheckIn={(id) => void checkIn(id)} onRetry={onRetry} onUndo={() => void onUndo()} />;
}
