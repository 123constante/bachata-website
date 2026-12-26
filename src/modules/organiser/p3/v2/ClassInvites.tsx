import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { shareHref } from '@/modules/admin-organisers/invitePersonModel';
import { useGatedCopy } from '../onboarding/gate';
import { Avatar, initialsOf } from './PeoplePickerScreen';
import { V2Sheet } from './V2Sheet';
import { flags } from '@/lib/featureFlags';
import { SESSION_ENDED, isNetworkFailure } from '../../shared/selfServeErrors';
import { isSessionEndedError } from '../data/sessionEnded';
import { SAVE_TIMEOUT_MS, withTimeout } from '../../shared/venueAdd';
import { ONE_PERSON_LINK } from '../../shared/singleUseLink';
import './people.css';

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
const rpc: Rpc = (fn, args) => (supabase.rpc as unknown as Rpc)(fn, args);
// Keeps the error code: a signed-out call is told apart by Postgres 42501 / PGRST301 (isSessionEndedError).
const must = (r: { data: unknown; error: { message: string; code?: string } | null }) => { if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code }); return r.data; };

export interface ClassInvite {
  invite_id: string; display_name: string; program_item_id: string | null; added_session_id: string | null;
  forward: boolean; made_on_date: string | null; last_sent_at: string | null; expires_at: string | null; status: 'open' | 'expired' | 'claimed';
}
export interface InviteLink { invite_id: string; token: string; expires_at: string | null }

/** One row of organiser_class_invites_waiting_v1 (admin#2436): open or expired invites the organiser still waits on. */
export interface WaitingInvite {
  invite_id: string; display_name: string; series_id: string; event_name: string; class_title: string;
  next_date: string; last_sent_at: string | null; status: 'open' | 'expired';
}

/** One row of organiser_classes_without_teachers_v1 (admin#2449): a class in the next 7 days with no teachers. */
export interface NoTeacherClass {
  series_id: string; event_name: string; occurrence_id: string; date: string; session_id: string | null;
  added_only: boolean; class_title: string; start_time: string | null;
}
export const noTeachersKey = (organiserId: string) => ['classes-without-teachers', organiserId] as const;
/** One row of organiser_class_teachers_week_v1: a class this week with its teachers. */
export interface WeekClass extends NoTeacherClass { teachers: string[]; invite_pending: boolean }
export const classTeachersWeekKey = (pageId: string) => ['class-teachers-week', pageId] as const;

export const classInvitesKey = (occurrenceId: string) => ['class-invites', occurrenceId] as const;
export const waitingInvitesKey = (organiserId: string) => ['class-invites-waiting', organiserId] as const;
const MAX_NAME = 80;
const CAP_COPY = 'You have 20 invites waiting. Remove one first.';
export const FAIL_COPY = 'Couldn\u2019t make the link. Try again.';
export const NO_REPLY_COPY = 'No reply. The old link may have stopped working. Tap Resend again.';
const NO_SIGNAL_COPY = 'No reply. Check your signal and try again.';
export const CLOSED_COPY = 'This invite is closed. They may have joined already.';
/** A failed Resend in words (Home and the event page): signed out, no reply (offline / time limit), closed, or the link line. */
export function resendFailure(e: unknown): { text: string; closed: boolean } {
  const m = String((e as { message?: unknown } | null)?.message ?? '');
  if (/^permission_denied: invite_closed/.test(m)) return { text: CLOSED_COPY, closed: true };
  if (isSessionEndedError(e)) return { text: SESSION_ENDED, closed: false };
  if (m === 'timeout' || isNetworkFailure(e)) return { text: NO_REPLY_COPY, closed: false };
  return { text: FAIL_COPY, closed: false };
}

const isTimeout = (e: unknown) => (e as { message?: unknown } | null)?.message === 'timeout';
/** A failed new link or Remove: signed out, no reply, else the caller's own line. */
export const sendFailure = (e: unknown, other: (e: unknown) => string = () => FAIL_COPY): string =>
  (isSessionEndedError(e) ? SESSION_ENDED : isTimeout(e) || isNetworkFailure(e) ? NO_SIGNAL_COPY : other(e));

/**
 * The ONE send for every invite button (P531's rules). Offline it goes at once and fails, never parked until the signal
 * comes back; a call with no reply in SAVE_TIMEOUT_MS ends the wait, so the button is tappable again. A late reply to
 * the LAST tap still lands: the server already made the link.
 */
export function useInviteSend<V, R>({ send, onDone, onFail, onStart }: {
  send: (v: V) => Promise<R>; onDone: (r: R, v: V) => void; onFail: (e: unknown, v: V) => void; onStart?: () => void;
}) {
  const taps = useRef(0);
  const late = useRef(0);
  return useMutation({
    networkMode: 'always',
    mutationFn: (v: V) => {
      const n = ++taps.current;
      late.current = 0;
      const call = send(v);
      call.then((r) => {
        if (late.current !== n) return;
        late.current = 0;
        onDone(r, v);
      }, () => undefined);
      return withTimeout(call, SAVE_TIMEOUT_MS);
    },
    onMutate: () => onStart?.(),
    onSuccess: onDone,
    onError: (e, v) => { if (isTimeout(e)) late.current = taps.current; onFail(e, v); },
  });
}

export async function listClassInvites(occurrenceId: string): Promise<ClassInvite[]> {
  const d = must(await rpc('organiser_class_invite_list_v1', { p_occurrence_id: occurrenceId }));
  return Array.isArray(d) ? (d as ClassInvite[]) : [];
}
export async function fetchWaitingInvites(organiserId: string): Promise<WaitingInvite[]> {
  const d = must(await rpc('organiser_class_invites_waiting_v1', { p_organiser_id: organiserId }));
  return Array.isArray(d) ? (d as WaitingInvite[]) : [];
}
/** organiser_classes_without_teachers_v1 may not be on prod yet: ANY error or non-array is "no rows". */
export async function classesWithoutTeachers(organiserId: string): Promise<NoTeacherClass[]> {
  try {
    const r = await rpc('organiser_classes_without_teachers_v1', { p_organiser_id: organiserId });
    return !r.error && Array.isArray(r.data) ? (r.data as NoTeacherClass[]) : [];
  } catch { return []; }
}
/** organiser_class_teachers_week_v1 may not be on prod yet: ANY error or non-array is "no rows". */
export async function classTeachersWeek(organiserId: string): Promise<WeekClass[]> {
  try {
    const r = await rpc('organiser_class_teachers_week_v1', { p_organiser_id: organiserId });
    return !r.error && Array.isArray(r.data) ? (r.data as WeekClass[]) : [];
  } catch { return []; }
}
async function createClassInvite(a: { occurrenceId: string; itemId: string | null; addedId: string | null; name: string; forward: boolean }): Promise<InviteLink> {
  const r = await rpc('organiser_class_invite_create_v1', {
    p_occurrence_id: a.occurrenceId, p_program_item_id: a.itemId, p_added_session_id: a.addedId, p_name: a.name, p_forward: a.forward,
  });
  // The whole error, not must(): the onboarding gate reads its code and details.
  if (r.error) throw r.error;
  return r.data as InviteLink;
}
export async function resendClassInvite(inviteId: string): Promise<InviteLink> {
  return must(await rpc('organiser_class_invite_resend_v1', { p_invite_id: inviteId })) as InviteLink;
}
async function revokeClassInvite(inviteId: string): Promise<void> {
  must(await rpc('organiser_class_invite_revoke_v1', { p_invite_id: inviteId }));
}

/** Open and expired invites for this class only; claimed ones are hidden. */
export function invitesForClass(list: ClassInvite[], c: { itemId: string | null; addedId: string | null }): ClassInvite[] {
  return list.filter((i) => (i.status === 'open' || i.status === 'expired')
    && ((c.itemId !== null && i.program_item_id === c.itemId) || (c.addedId !== null && i.added_session_id === c.addedId)));
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';
export const joinLink = (token: string) => `${window.location.origin}/join/class/${token}`;

export function inviteMessage(i: { name: string; classTitle: string; eventName: string; dateLabel: string; link: string }): string {
  return `Hi ${firstName(i.name)}, you're teaching ${i.classTitle} at ${i.eventName} on ${i.dateLabel}. Tap this link to join Bachata Calendar and you'll show on the class: ${i.link}`;
}
/** One row of organiser_unclaimed_teachers_v1 (admin#2441): a saved teacher whose profile nobody has claimed yet. */
export interface UnclaimedTeacher { profile_id: string; link_sent_at: string | null }
export interface TeacherClaimLink { link_id: string; token: string; expires_at: string | null; display_name: string }
export const unclaimedKey = (occurrenceId: string, ids: string[]) => ['unclaimed-teachers', occurrenceId, ...[...ids].sort()] as const;
/** The RPC takes at most 50 ids, so a longer list is asked for in calls of 50. No ids, no call. */
export async function fetchUnclaimedTeachers(occurrenceId: string, profileIds: string[]): Promise<UnclaimedTeacher[]> {
  const calls: string[][] = [];
  for (let i = 0; i < profileIds.length; i += 50) calls.push(profileIds.slice(i, i + 50));
  const answers = await Promise.all(calls.map(async (ids) => must(await rpc('organiser_unclaimed_teachers_v1', { p_occurrence_id: occurrenceId, p_profile_ids: ids }))));
  return answers.flatMap((d) => (Array.isArray(d) ? (d as UnclaimedTeacher[]) : []));
}
export async function createTeacherClaimLink(occurrenceId: string, profileId: string): Promise<TeacherClaimLink> {
  return must(await rpc('organiser_teacher_claim_link_v1', { p_occurrence_id: occurrenceId, p_profile_id: profileId })) as TeacherClaimLink;
}
export const claimLink = (token: string) => `${window.location.origin}/claim/teacher/${token}`;
export function claimMessage(i: { name: string; classTitle: string; eventName: string; dateLabel: string; link: string }): string {
  return `Hi ${firstName(i.name)}, you're teaching ${i.classTitle} at ${i.eventName} on ${i.dateLabel}. Tap to claim your teacher profile on Bachata Calendar: ${i.link}`;
}
const errorLine = (e: unknown) => (/20|cap|too many/i.test((e as { message?: string } | null)?.message ?? '') ? CAP_COPY : FAIL_COPY);

export interface ClassInvitesProps {
  occurrenceId: string; itemId: string | null; addedId: string | null;
  classTitle: string; eventName: string; dateLabel: string; canForward: boolean;
  /** From the picker's invite row: opens the invite sheet with this name filled (n changes on every tap). */
  prefill?: { name: string; n: number } | null;
  /** Every tab: only the invites for every date (forward), no way to make one. */
  viewOnly?: boolean;
}

const ROW = { minHeight: 44, display: 'inline-flex', alignItems: 'center' } as const;

/** "Send this to X": the message to copy or send on WhatsApp. Shared by the class screen and Home's waiting list. */
export function InviteReadySheet({ ready, onClose, look }: { ready: { name: string; message: string }; onClose: () => void; look?: 'match' }) {
  const match = look === 'match' && flags.organiserMatchEventPage;
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(ready.message); setCopied(true); } catch { setCopied(false); } };
  const close = () => { setCopied(false); onClose(); };
  return (
    <V2Sheet open title={`Send this to ${firstName(ready.name)}`} onClose={close} {...(match ? { className: 'pm-sheet', closeWord: 'Close' } : {})}>
      <textarea readOnly rows={7} className="fld" value={ready.message} aria-label="Invite message" data-testid="class-invite-message" onFocus={(e) => e.currentTarget.select()} />
      <p className="hint" data-testid="class-invite-one-person">{ONE_PERSON_LINK}</p>
      <button type="button" className="btn sec" style={match ? undefined : { minHeight: 48 }} onClick={() => void copy()}>{copied ? 'Copied' : 'Copy'}</button>
      <a className="btn sec" style={{ ...(match ? {} : { minHeight: 48 }), display: 'flex', alignItems: 'center', justifyContent: 'center' }} href={shareHref(ready.message)} target="_blank" rel="noopener noreferrer" data-testid="class-invite-whatsapp">WhatsApp</a>
      <button type="button" className="btn pri" style={match ? undefined : { minHeight: 48 }} data-testid="class-invite-done" onClick={close}>Done</button>
    </V2Sheet>
  );
}

/** Under a class's Teachers group: pending invites and "Invite a teacher who isn't on the site". */
export function ClassInvites(p: ClassInvitesProps) {
  const qc = useQueryClient();
  const gated = useGatedCopy();
  const q = useQuery({ queryKey: classInvitesKey(p.occurrenceId), queryFn: () => listClassInvites(p.occurrenceId) });
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorRow, setErrorRow] = useState<string | null>(null);
  const [ready, setReady] = useState<{ name: string; message: string } | null>(null);
  useEffect(() => {
    if (!p.prefill) return;
    setName(p.prefill.name.slice(0, MAX_NAME)); setError(null); setErrorRow(null); setAsking(true);
  }, [p.prefill]);
  const refresh = () => qc.invalidateQueries({ queryKey: classInvitesKey(p.occurrenceId) });
  const show = (n: string, l: InviteLink) => setReady({ name: n, message: inviteMessage({ name: n, classTitle: p.classTitle, eventName: p.eventName, dateLabel: p.dateLabel, link: joinLink(l.token) }) });

  const create = useInviteSend({
    send: ({ name: n, forward }: { name: string; forward: boolean }) => createClassInvite({ occurrenceId: p.occurrenceId, itemId: p.itemId, addedId: p.itemId ? null : p.addedId, name: n, forward }),
    onStart: () => { setError(null); setErrorRow(null); },
    // A late reply must not wipe another name typed since.
    onDone: (l, { name: n }) => { setAsking(false); setName((cur) => (cur.trim() === n ? '' : cur)); setError(null); show(n, l); void refresh(); },
    onFail: (e) => { setError(gated(e, (x) => sendFailure(x, errorLine))); if (isTimeout(e)) void refresh(); },
  });
  const resend = useInviteSend({
    send: (i: ClassInvite) => resendClassInvite(i.invite_id),
    onDone: (l, i) => { setError(null); setErrorRow(null); show(i.display_name, l); void refresh(); },
    onFail: (e, i) => { const f = resendFailure(e); setErrorRow(i.invite_id); setError(f.text); if (f.closed) void refresh(); },
  });
  const revoke = useInviteSend({
    send: (i: ClassInvite) => revokeClassInvite(i.invite_id),
    onDone: () => { setError(null); setErrorRow(null); void refresh(); },
    onFail: (e, i) => { setErrorRow(i.invite_id); setError(sendFailure(e, errorLine)); },
  });

  const pending = invitesForClass(q.data ?? [], p).filter((i) => !p.viewOnly || i.forward);
  const trimmed = name.trim();
  const rowHasError = !!error && !asking && !!errorRow && pending.some((i) => i.invite_id === errorRow);

  return (
    <div className="grp" data-testid="class-invites">
      {flags.organiserMatchEventPage ? <div className="pm-rows">{pending.map((i) => (
        <div className="pm-irow" key={i.invite_id} data-testid="class-invite-chip">
          <i className="pm-face" aria-hidden="true">{initialsOf(i.display_name)}</i>
          <span className="pm-who">
            <b>{i.display_name}</b>
            <small className={`pm-sub${i.status === 'expired' ? ' pm-bad' : ''}`}>{i.status === 'expired' ? 'Link expired' : 'Invited, not joined yet'}</small>
          </span>
          <button type="button" className="pm-chip" disabled={resend.isPending} onClick={() => resend.mutate(i)}>Resend</button>
          <button type="button" className="pm-link" disabled={revoke.isPending} onClick={() => revoke.mutate(i)}>Remove</button>
          {error && !asking && errorRow === i.invite_id && <p className="pm-err" role="alert" data-testid="class-invite-error">{error}</p>}
        </div>
      ))}</div> : pending.map((i) => (
        <div key={i.invite_id} data-testid="class-invite-chip" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Avatar id={i.invite_id} name={i.display_name} url={null} size={36} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>{i.display_name}</b>
            <span className="hint" style={{ display: 'block', margin: 0 }}>{i.status === 'expired' ? 'Link expired' : 'Invited, not joined yet'}</span>
          </span>
          <button type="button" className="btn sec" style={{ ...ROW, width: 'auto', padding: '0 12px' }} disabled={resend.isPending} onClick={() => resend.mutate(i)}>Resend</button>
          <button type="button" className="btn sec" style={{ ...ROW, width: 'auto', padding: '0 12px' }} disabled={revoke.isPending} onClick={() => revoke.mutate(i)}>Remove</button>
        </div>
      ))}
      {error && !asking && !(flags.organiserMatchEventPage && rowHasError) && <p className={flags.organiserMatchEventPage ? 'pm-err' : 'err'} role="alert" data-testid="class-invite-error">{error}</p>}
      {!flags.organiserMatchEventPage && <button type="button" className="btn sec" style={{ minHeight: 48, width: '100%' }} onClick={() => { setError(null); setAsking(true); }}>+ Invite a teacher who isn&rsquo;t on the site</button>}
      {asking && (
        <V2Sheet open title="Invite a teacher" onClose={() => { setAsking(false); setError(null); setErrorRow(null); }} {...(flags.organiserMatchEventPage ? { className: 'pm-sheet', closeWord: 'Back' } : {})}>
          <label className="flab" htmlFor="ci-name">Their name</label>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="ci-name" className="fld" type="text" autoFocus required maxLength={MAX_NAME} value={name} onChange={(e) => setName(e.target.value)} />
          {error && <p className="err" role="alert" data-testid="class-invite-error">{error}</p>}
          {p.canForward ? (
            <>
              <button type="button" className="btn pri" style={flags.organiserMatchEventPage ? undefined : { minHeight: 48 }} disabled={!trimmed || create.isPending} onClick={() => create.mutate({ name: trimmed, forward: true })}>{create.isPending ? 'Making the link...' : 'This date and all later dates'}</button>
              <button type="button" className="btn sec" style={flags.organiserMatchEventPage ? undefined : { minHeight: 48 }} disabled={!trimmed || create.isPending} onClick={() => create.mutate({ name: trimmed, forward: false })}>Just this date</button>
            </>
          ) : (
            <button type="button" className="btn pri" style={flags.organiserMatchEventPage ? undefined : { minHeight: 48 }} disabled={!trimmed || create.isPending} onClick={() => create.mutate({ name: trimmed, forward: false })}>{create.isPending ? 'Making the link...' : 'Invite on WhatsApp'}</button>
          )}
        </V2Sheet>
      )}
      {ready && <InviteReadySheet ready={ready} look="match" onClose={() => setReady(null)} />}
    </div>
  );
}
