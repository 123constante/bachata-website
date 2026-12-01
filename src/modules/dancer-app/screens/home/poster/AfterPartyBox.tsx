import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { dateParts } from '../../nights/nightsDates';
import { doorDate } from '../../tickets/cardKit';
import { PARTY_CHAT_ENABLED } from '../../nights/partyChatFlag';
import { UNREAD_KEY, fetchPartyUnread } from '../../nights/partyChatApi';
import './afterPartyBox.css';

/** Flag VITE_ENABLE_PARTY_BOX (default OFF) AND the party chat flag. Read at render so tests can flip it. */
export const PARTY_BOX_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_PARTY_BOX === 'true' && PARTY_CHAT_ENABLED();

/** The states the box shows. closed / hidden / ok:false / anything unknown = no box (null). */
export type PartyBox = { state: 'none' | 'in' | 'in_other_city' | 'open'; city: string; date: string; chatId: string | null };

const SHOWN = ['none', 'in', 'in_other_city', 'open'];

/** get_party_box_v1 / join_party_from_ticket_v1 reply -> the box, or null when nothing should show. */
export const parsePartyBox = (data: unknown): PartyBox | null => {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.ok !== true || typeof d.state !== 'string' || !SHOWN.includes(d.state)) return null;
  const city = typeof d.city_name === 'string' ? d.city_name.trim() : '';
  const date = typeof d.party_date === 'string' ? d.party_date.slice(0, 10) : '';
  if (!city || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const chatId = typeof d.chat_id === 'string' && d.chat_id ? d.chat_id : null;
  if (d.state === 'open' && !chatId) return null;
  return { state: d.state as PartyBox['state'], city, date, chatId };
};

/** null on any failure: the box stays silent. */
export const fetchPartyBox = async (occurrenceId: string): Promise<PartyBox | null> => {
  try {
    const { data, error } = await rpcLoose('get_party_box_v1', { p_occurrence_id: occurrenceId });
    return error ? null : parsePartyBox(data);
  } catch {
    return null;
  }
};

/** joined = the RPC said ok (box may be null if the reply is a state with no box); failed = network or ok:false. */
export const joinPartyFromTicket = async (occurrenceId: string): Promise<{ joined: true; box: PartyBox | null } | { joined: false }> => {
  try {
    const { data, error } = await rpcLoose('join_party_from_ticket_v1', { p_occurrence_id: occurrenceId });
    if (error || !data || typeof data !== 'object' || (data as { ok?: unknown }).ok !== true) return { joined: false };
    return { joined: true, box: parsePartyBox(data) };
  } catch {
    return { joined: false };
  }
};

/** "Saturday 5 December": the hero's date words (doorDate without the year); dateParts only if doorDate cannot read it. */
const words = (key: string): string => {
  const s = doorDate(key);
  if (s) return s.replace(/ \d{4}$/, '');
  const p = dateParts(key);
  return `${p.fullWeekday} ${p.day} ${p.month}`;
};

const Box = ({ occurrenceId }: { occurrenceId: string }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const key = ['party-box', occurrenceId, user?.id ?? null] as const;
  const q = useQuery({ queryKey: key, queryFn: () => fetchPartyBox(occurrenceId), enabled: !!user, retry: false, staleTime: 30_000 });
  const b = q.data ?? null;
  const unreadQ = useQuery({
    queryKey: [...UNREAD_KEY, b?.chatId ?? null],
    queryFn: () => fetchPartyUnread(b?.chatId as string),
    enabled: !!user && b?.state === 'open' && !!b?.chatId,
    retry: false,
    staleTime: 0,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const sending = useRef(false);
  if (!user || !b) return null;
  const date = words(b.date);

  if (b.state === 'in' || b.state === 'in_other_city') {
    return (
      <section className="ap" data-testid="after-party-box" data-state={b.state}>
        <span className="in">You&rsquo;re in</span>
        <h4>{b.city} group &middot; {date}</h4>
        <p>The group chat opens when 7 dancers have joined. We&rsquo;ll email you when it does.</p>
      </section>
    );
  }
  if (b.state === 'open') {
    const u = unreadQ.data ?? null;
    const n = u && !u.muted && u.unread > 0 ? (u.unread >= 99 ? '99+' : String(u.unread)) : null;
    return (
      <section className="ap" data-testid="after-party-box" data-state="open">
        {n && <span className="ub" data-testid="after-party-unread" aria-label={`${n} new messages`}>{n}</span>}
        <span className="kick">After-party</span>
        <h4>{b.city} group is open</h4>
        <button type="button" className="btn" onClick={() => nav(`/app/party-chat/${b.chatId}`)}>Open the chat</button>
      </section>
    );
  }

  const join = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setErr(false);
    const r = await joinPartyFromTicket(occurrenceId);
    sending.current = false;
    setBusy(false);
    if (r.joined) qc.setQueryData(key, r.box);
    else setErr(true);
  };
  return (
    <section className="ap" data-testid="after-party-box" data-state="none">
      <span className="kick">Pre-party or after-party?</span>
      <h4>Find your crew for {date}</h4>
      <ol className="steps">
        <li><b>1</b>Join the {b.city} group</li>
        <li><b>2</b>The chat opens when 7 dancers join</li>
        <li><b>3</b>Plan where to go, together</li>
      </ol>
      {err && <p className="err" role="alert">Could not join. Try again.</p>}
      <button type="button" className="btn" disabled={busy} onClick={() => void join()}>{busy ? <>Joining&hellip;</> : `Join ${b.city} group`}</button>
    </section>
  );
};

/**
 * After-party box D2: under the ticket stub on poster Home. Both flags off, or no occurrence id
 * (null or undefined) = nothing rendered and no RPC. Loading, error, closed, hidden = nothing.
 */
const AfterPartyBox = ({ occurrenceId }: { occurrenceId: string | null | undefined }) => {
  if (!occurrenceId || !PARTY_BOX_ENABLED()) return null;
  return <Box occurrenceId={occurrenceId} />;
};

export default AfterPartyBox;
