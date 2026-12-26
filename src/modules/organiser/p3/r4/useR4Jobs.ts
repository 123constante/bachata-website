import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';
import { SAVE_TIMEOUT_MS, withTimeout } from '@/modules/organiser/shared/venueAdd';
import { flags } from '@/lib/featureFlags';
import { ORGANISER_HOME_KEY, fetchIncomingAccessRequests, incomingAccessRequestsQueryKey, type OrganiserHome } from '@/modules/organiser/shared/selfServeApi';
import { rowsOf } from '../data/home';
import { useP3Home } from '../data/useP3Data';
import { todoSeriesIdsOf, todosOf } from '../model/strip';
import { P3_PATHS } from '../shell/paths';
import { classesWithoutTeachers, fetchWaitingInvites, inviteMessage, joinLink, noTeachersKey, resendClassInvite, resendFailure, waitingInvitesKey, type NoTeacherClass, type WaitingInvite } from '../v2/ClassInvites';
import { R4_WAIT_CAP, inviteDateLabel, r4WaitingOf, type R4WaitItem } from './r4Model';

const SHORT_DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((n) => n.slice(0, 3));
const SHORT_MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((n) => n.slice(0, 3));
/** "Fri 11 Dec" from an ISO date; the text itself when it is not ISO. */
function shortJobDay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${SHORT_DOW[d.getUTCDay()]} ${d.getUTCDate()} ${SHORT_MON[d.getUTCMonth()]}`;
}

/** A bell row: a job on this page (same words and destination as the old Waiting row) or one other page's to-dos. */
export type R4Job = R4WaitItem | { key: string; title: string; detail: string; action: string; go: 'page'; id: string };

/** Who may answer a join request (owner click 2026-12-20, SD6): owners and managers. */
const isJobEditor = (role: string | null | undefined) => role === 'owner' || role === 'manager';

/**
 * The jobs list, pure: this page's r4WaitingOf list (all seven kinds), the match-Home
 * invite words, then one row per OTHER page with to-dos (SD1). Shared by the hook and the tests.
 */
export function r4JobsOf(i: {
  home: OrganiserHome | undefined; pageId: string | null; requests: readonly { requestId: string; requesterEmail: string | null }[] | null;
  invites: readonly WaitingInvite[] | null; noTeachers: readonly NoTeacherClass[] | null;
}): { page: R4Job[]; others: R4Job[]; otherCount: number } {
  const { home, pageId } = i;
  if (!home || !pageId) return { page: [], others: [], otherCount: 0 };
  const role = home.organisers.find((o) => o.id === pageId)?.role ?? null;
  // Drafts are not jobs (spec 08 has none; the Drafts block lists every draft): the old WaitingList `short` rule.
  const rows = rowsOf(home, pageId).filter((r) => r.lifecycle !== 'draft');
  // Uncapped: the bell caps the page and other-page rows together.
  const full = r4WaitingOf({ rows, todoIds: todoSeriesIdsOf(home, pageId), requests: i.requests, editor: isJobEditor(role), invites: i.invites, noTeachers: i.noTeachers, cap: Infinity }).items;
  const page = full.map((it) => {
    const v = it.go === 'resend' ? (i.invites ?? []).find((x) => x.invite_id === it.id) : undefined;
    return v ? { ...it, title: `${v.display_name} hasn\u2019t joined yet`, detail: `Teaching ${v.class_title} at ${v.event_name} on ${shortJobDay(v.next_date)}.${v.status === 'expired' ? ' Their link has expired.' : ''}` } : it;
  });
  const others: R4Job[] = [];
  let otherCount = 0;
  for (const o of home.organisers) {
    if (o.id === pageId) continue;
    const n = todosOf(home, o.id);
    if (n <= 0) continue;
    otherCount += n;
    others.push({ key: `o-${o.id}`, title: `${o.name || 'Your other'} page`, detail: `${n} ${n === 1 ? 'thing needs' : 'things need'} you there.`, action: 'Open', go: 'page', id: o.id });
  }
  return { page, others, otherCount };
}

/** Where a job row goes (the old WaitingList's destinations). Resend runs in place, so it has none. */
export function jobPathOf(it: R4Job, noTeachers: readonly NoTeacherClass[] | null): string | null {
  switch (it.go) {
    case 'resend': return null;
    case 'teachers': { const c = (noTeachers ?? []).find((x) => x.occurrence_id === it.id); return c ? P3_PATHS.eventNight(c.series_id, c.occurrence_id) : null; }
    case 'answer': return `${P3_PATHS.youTeam}?answer=${encodeURIComponent(it.id)}`;
    case 'place': return P3_PATHS.eventEdit(it.id);
    case 'dates': return P3_PATHS.eventAll(it.id);
    case 'photo': return P3_PATHS.eventDetails(it.id);
    case 'page': return `${P3_PATHS.youSwitch}?o=${encodeURIComponent(it.id)}`;
    default: return P3_PATHS.event(it.id);
  }
}

/**
 * Home's Resend, held ABOVE the Organiser screens (module memory, never storage): the calendar link unmounts
 * R4Shell and a pushed page unmounts the jobs provider, but the old link is already dead once the server answers,
 * so the new one must survive. Tied to the signed-in user: another user (or signed out) sees none of it.
 * Unsent sheets wait in the lostReadyQueue (`queue`; the first is the open sheet), one entry per invite with its
 * request's sequence number: a reply for another teacher waits behind the open sheet, a newer reply for the same
 * invite replaces its entry, and a reply older than one already delivered for that invite is dropped.
 */
export interface R4Ready { inviteId: string; seq: number; name: string; message: string }
interface ResendState { owner: string | null; busyId: string | null; error: { id: string; seq: number; text: string } | null; queue: readonly R4Ready[] }
const NO_RESEND: ResendState = { owner: null, busyId: null, error: null, queue: [] };
let rs: ResendState = NO_RESEND;
let seq = 0;
/** Per invite: the newest request whose reply was delivered. Kept after its sheet is closed, so an older late reply stays dropped. */
let delivered = new Map<string, number>();
/**
 * resendSuperseded (P533): per invite, the Resends started and not yet answered (a timed-out one included), and
 * the newest reply held back because a NEWER Resend for that invite can still succeed and replace its link.
 * The held reply is shown only if every newer send fails; a newer reply drops it.
 */
let pendingSends = new Map<string, Set<number>>();
let heldBack = new Map<string, R4Ready>();
/** Failed sends whose failure put a held (older, live) link on screen: their error line is not shown over it. */
let releasedBy = new Set<number>();
const newerPending = (inviteId: string, n: number) => [...(pendingSends.get(inviteId) ?? [])].some((m) => m > n);
const settle = (inviteId: string, n: number) => {
  const s = pendingSends.get(inviteId);
  s?.delete(n);
  if (s && s.size === 0) pendingSends.delete(inviteId);
};
/** The invite is closed: no link for it works. Drop the held reply, and any older one still to come. */
function resendClosedDropsHeld(inviteId: string, n: number): void {
  heldBack.delete(inviteId);
  delivered.set(inviteId, Math.max(n, delivered.get(inviteId) ?? 0));
}
/** Puts a reply's sheet in the queue (or replaces this invite's entry); older than one delivered = dropped. */
function deliver(inviteId: string, n: number, e: R4Ready | null, p: Partial<ResendState>): void {
  if ((delivered.get(inviteId) ?? 0) > n) return;
  if (rs.error?.id === inviteId && rs.error.seq <= n) p.error = null;
  if (!e) return;
  delivered.set(inviteId, n);
  const at = rs.queue.findIndex((x) => x.inviteId === inviteId);
  p.queue = at < 0 ? [...rs.queue, e] : rs.queue.map((x, k) => (k === at ? e : x));
}
/** The client of the last Resend: closing its sheet re-reads the waiting list even when Home has gone. */
let lastQc: QueryClient | null = null;
const subs = new Set<() => void>();
const setRs = (p: Partial<ResendState>) => { rs = { ...rs, ...p }; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Forget everything kept; replies still in flight are dropped (owner or sequence no longer match). */
const clearFor = (owner: string | null) => { seq += 1; delivered = new Map(); pendingSends = new Map(); heldBack = new Map(); releasedBy = new Set(); setRs({ ...NO_RESEND, owner }); };
/** Sign-out clears the kept link and error wherever the user is (Home mounted or not): the app's own auth events. */
let listening = false;
function listenForSignOut(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  getSupabase().then((sb) => { sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') clearFor(null); }); }, () => { listening = false; });
}
/** The Resend state for this user; a different user (or none) clears it. `ready` = the open sheet (first in the queue). */
export function useR4Resend(): { owner: string | null; busyId: string | null; error: ResendState['error']; ready: R4Ready | null; closeReady: () => void } {
  const owner = useAuth().user?.id ?? null;
  const s = useSyncExternalStore(subscribe, () => rs);
  useEffect(() => { if (rs.owner !== owner) clearFor(owner); }, [owner]);
  const mine = s.owner === owner ? s : { ...NO_RESEND, owner };
  const top = mine.queue[0] ?? null;
  return {
    owner: mine.owner, busyId: mine.busyId, error: mine.error, ready: top,
    closeReady: () => { setRs({ queue: rs.queue.filter((x) => x !== top) }); void lastQc?.invalidateQueries({ queryKey: ['class-invites-waiting'] }); },
  };
}

/** One Resend: invite details captured at tap time; the reply is kept even if Home has gone, or comes after the time limit. */
function startResend(owner: string | null, v: WaitingInvite | undefined, inviteId: string, qc: QueryClient, pageId: string): void {
  if (rs.busyId !== null || rs.owner !== owner) return;
  listenForSignOut();
  const n = ++seq;
  lastQc = qc;
  const name = v?.display_name ?? 'this teacher';
  setRs({ busyId: inviteId, error: null });
  const sends = pendingSends.get(inviteId) ?? new Set<number>();
  sends.add(n);
  pendingSends.set(inviteId, sends);
  const call = resendClassInvite(inviteId);
  call.then((l) => {
    if (rs.owner !== owner) return;
    settle(inviteId, n);
    const p: Partial<ResendState> = seq === n ? { busyId: null } : {};
    const e: R4Ready | null = v ? { inviteId, seq: n, name, message: inviteMessage({ name, classTitle: v.class_title, eventName: v.event_name, dateLabel: inviteDateLabel(v.next_date), link: joinLink(l.token) }) } : null;
    if (newerPending(inviteId, n)) {
      // resendSuperseded: a newer Resend started for this invite and can still replace this link. Held, not shown.
      const h = heldBack.get(inviteId);
      if (e && (!h || h.seq < n)) heldBack.set(inviteId, e);
      setRs(p);
      return;
    }
    if ((heldBack.get(inviteId)?.seq ?? 0) <= n) heldBack.delete(inviteId);
    // Older than a reply already delivered for this invite: its link is dead. Dropped, and a newer error stays.
    deliver(inviteId, n, e, p);
    setRs(p);
  }, (err: unknown) => {
    if (rs.owner !== owner) return;
    settle(inviteId, n);
    if (resendFailure(err).closed) {
      resendClosedDropsHeld(inviteId, n);
      // Already past the time limit: the "no reply" line is up, so the closed words replace it here.
      if (rs.error?.id === inviteId && rs.error.seq === n) {
        setRs({ error: { id: inviteId, seq: n, text: `Resend to ${name}: ${resendFailure(err).text}` } });
        void qc.invalidateQueries({ queryKey: waitingInvitesKey(pageId) });
      }
      return;
    }
    // This send failed: a reply held back for it is the live link again once no newer send is left to succeed.
    const h = heldBack.get(inviteId);
    if (!h || newerPending(inviteId, h.seq)) return;
    heldBack.delete(inviteId);
    releasedBy.add(n);
    // Its time-limit error may already be up: the live link replaces it.
    const p: Partial<ResendState> = rs.error?.id === inviteId && rs.error.seq === n ? { error: null } : {};
    deliver(inviteId, h.seq, h, p);
    setRs(p);
  });
  withTimeout(call, SAVE_TIMEOUT_MS).catch((e: unknown) => {
    // Left useMutation, so the MutationCache report in App.tsx no longer fires: report here, once per failed tap.
    reportClientErrorLazy(e, 'save_failed');
    if (rs.owner !== owner || seq !== n) return;
    // Its failure showed the older reply it held back (a live link): no error line over that sheet.
    if (releasedBy.delete(n)) { setRs({ busyId: null }); return; }
    const f = resendFailure(e);
    setRs({ busyId: null, error: { id: inviteId, seq: n, text: `Resend to ${name}: ${f.text}` } });
    if (f.closed) void qc.invalidateQueries({ queryKey: waitingInvitesKey(pageId) });
  });
}

/** Tests only: forget the kept Resend between cases. */
export function resetR4Resend(): void { seq += 1; lastQc = null; delivered = new Map(); pendingSends = new Map(); heldBack = new Map(); releasedBy = new Set(); rs = NO_RESEND; subs.forEach((f) => f()); }

export interface R4Jobs {
  /** This page's jobs, whole list (the hero shows the first). */
  page: R4Job[];
  /** Bell rows: this page's jobs then other pages, capped at R4_WAIT_CAP. */
  shown: R4Job[];
  /** "and N more" under the bell rows. */
  more: number;
  /** The pip: this page's jobs plus other pages' to-dos (SD1). 0 = no pip. */
  count: number;
  /** A jobs read failed and there is no last known list: never a false 0 (the rows that did load stay). */
  failed: boolean;
  loading: boolean;
  retry: () => void;
  pathOf: (it: R4Job) => string | null;
  resend: { run: (id: string) => void; busyId: string | null; error: { id: string; text: string } | null; ready: { name: string; message: string } | null; closeReady: () => void };
}

/** One jobs list for organiser Home: the hero and the bell both read this (same cached reads, same pure model). */
export function useR4Jobs(pageId: string | null, opts: { refreshOnMount?: boolean } = {}): R4Jobs {
  const home = useP3Home();
  const qc = useQueryClient();
  const id = pageId ?? '';
  // Join requests: owners and managers only (the RPC throws not_authorised for a viewer, which is not a jobs failure).
  const editor = isJobEditor(home.data?.organisers.find((o) => o.id === pageId)?.role);
  const requests = useQuery({ queryKey: incomingAccessRequestsQueryKey(id), queryFn: () => fetchIncomingAccessRequests(id), enabled: !!pageId && editor });
  const invites = useQuery({ queryKey: waitingInvitesKey(id), queryFn: () => fetchWaitingInvites(id), enabled: !!pageId && flags.organiserClassInvites });
  const noTeachers = useQuery({ queryKey: noTeachersKey(id), queryFn: () => classesWithoutTeachers(id), enabled: !!pageId && flags.organiserNoTeachersCard });
  // Back from a job screen (pageId turns non-null on Home): re-read, so a job just done is gone. The Home key
  // too: place / dates / photo jobs come from it. cancelRefetch false = a first load in flight is reused, not doubled.
  useEffect(() => {
    if (!opts.refreshOnMount || !pageId) return;
    const keep = { cancelRefetch: false };
    void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY }, keep);
    void qc.invalidateQueries({ queryKey: incomingAccessRequestsQueryKey(pageId) }, keep);
    if (flags.organiserClassInvites) void qc.invalidateQueries({ queryKey: waitingInvitesKey(pageId) }, keep);
    if (flags.organiserNoTeachersCard) void qc.invalidateQueries({ queryKey: noTeachersKey(pageId) }, keep);
  }, [opts.refreshOnMount, pageId, qc]);
  const inv = flags.organiserClassInvites ? invites.data ?? null : null;
  const nt = flags.organiserNoTeachersCard ? noTeachers.data ?? null : null;
  const j = useMemo(() => r4JobsOf({ home: home.data, pageId, requests: requests.data ?? null, invites: inv, noTeachers: nt }), [home.data, pageId, requests.data, inv, nt]);
  const owner = useAuth().user?.id ?? null;
  const r = useR4Resend();
  const all = [...j.page, ...j.others];
  // Per read (the no-teachers read stays silent): a failed one with no last known list.
  const invitesOn = flags.organiserClassInvites;
  const failed = (editor && requests.isError && !requests.data) || (invitesOn && invites.isError && !invites.data) || (home.isError && !home.data);
  return {
    page: j.page,
    shown: all.slice(0, R4_WAIT_CAP),
    more: Math.max(0, all.length - R4_WAIT_CAP),
    count: j.page.length + j.otherCount,
    failed,
    loading: home.isPending || (editor && requests.isPending) || (invitesOn && invites.isPending),
    retry: () => { void home.refetch(); if (editor) void requests.refetch(); if (flags.organiserClassInvites) void invites.refetch(); if (flags.organiserNoTeachersCard) void noTeachers.refetch(); },
    pathOf: (it) => jobPathOf(it, nt),
    resend: {
      // A second tap while one is sending does nothing (no double send).
      run: (inviteId) => { if (pageId) startResend(owner, (invites.data ?? []).find((x) => x.invite_id === inviteId), inviteId, qc, pageId); },
      busyId: r.busyId,
      error: r.error,
      ready: r.ready,
      closeReady: r.closeReady,
    },
  };
}

/** The Design 2 hero for the first job (spec 08 / 09): big line, sub line, button word. */
export function jobHeroOf(it: R4Job): { big: string; sub: string; button: string } {
  switch (it.go) {
    case 'dates': return { big: `${it.title} needs dates`, sub: 'It is live, but no dates are coming up.', button: it.action };
    case 'photo': return { big: `${it.title} needs a photo`, sub: 'It is the first thing dancers see.', button: it.action };
    case 'place': return { big: `${it.title} needs a venue`, sub: 'It needs a venue before it can go live.', button: it.action };
    default: return { big: it.title, sub: it.detail, button: it.action };
  }
}

/** No jobs, nothing loading: a stand-in for screens and tests that draw Home without the reads. */
export const R4_NO_JOBS: R4Jobs = {
  page: [], shown: [], more: 0, count: 0, failed: false, loading: false, retry: () => {}, pathOf: () => null,
  resend: { run: () => {}, busyId: null, error: null, ready: null, closeReady: () => {} },
};

/** The one Home jobs list: R4JobsProvider (R4HomeBell.tsx) fills it once in R4Shell; the hero and the bell read it. No provider = no jobs. */
export const R4JobsCtx = createContext<R4Jobs | null>(null);
export const useR4JobsShared = (): R4Jobs => useContext(R4JobsCtx) ?? R4_NO_JOBS;
