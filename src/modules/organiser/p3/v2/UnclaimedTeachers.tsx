import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { initialsOf } from './PeoplePickerScreen';
import './people.css';
import { claimLink, claimMessage, createTeacherClaimLink, fetchUnclaimedTeachers, InviteReadySheet, sendFailure, unclaimedKey, useInviteSend } from './ClassInvites';

export interface UnclaimedTeachersProps {
  occurrenceId: string;
  /** Teaching chips that were already saved when the sheet opened. */
  people: { id: string; name: string }[];
  classTitle: string; eventName: string; dateLabel: string;
}

const BTN = { minHeight: 44, display: 'inline-flex', alignItems: 'center', width: 'auto', padding: '0 12px' } as const;

/** One read for a whole list of teachers: every caller with the same ids shares one request and one cache entry. */
function useUnclaimedTeacherIds(occurrenceId: string, ids: string[], enabled: boolean) {
  const key = unclaimedKey(occurrenceId, ids);
  const q = useQuery({ queryKey: key, queryFn: () => fetchUnclaimedTeachers(occurrenceId, ids), enabled: enabled && ids.length > 0 });
  return { key, q };
}

/** Under the teacher chips: "<Name> hasn't claimed their profile yet" + a claim link to send on WhatsApp. */
export function UnclaimedTeachers(p: UnclaimedTeachersProps) {
  const qc = useQueryClient();
  const ids = p.people.map((x) => x.id);
  const { key, q } = useUnclaimedTeacherIds(p.occurrenceId, ids, true);
  const [ready, setReady] = useState<{ name: string; message: string } | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const make = useInviteSend({
    send: (x: { id: string; name: string }) => createTeacherClaimLink(p.occurrenceId, x.id),
    onDone: (l, x) => {
      setError(null);
      setReady({ name: x.name, message: claimMessage({ name: x.name, classTitle: p.classTitle, eventName: p.eventName, dateLabel: p.dateLabel, link: claimLink(l.token) }) });
      void qc.invalidateQueries({ queryKey: key });
    },
    onFail: (e, x) => setError({ id: x.id, text: sendFailure(e) }),
  });
  if (q.isError || !q.data || q.data.length === 0) return null;
  const sent = new Map(q.data.map((r) => [r.profile_id, r.link_sent_at]));
  const rows = p.people.filter((x) => sent.has(x.id));
  if (rows.length === 0) return null;
  return (
    <div data-testid="unclaimed-teachers" className={flags.organiserMatchEventPage ? 'pm-rows' : undefined}>
      {rows.map((x) => (flags.organiserMatchEventPage ? (
        <div key={x.id}>
          <div className="pm-irow">
            <i className="pm-face" aria-hidden="true">{initialsOf(x.name)}</i>
            <span className="pm-who"><b>{x.name}</b><small className="pm-sub">Profile not claimed yet</small></span>
            <button type="button" className="pm-chip" disabled={make.isPending} onClick={() => make.mutate(x)}>
              {sent.get(x.id) ? 'Send again' : 'Invite on WhatsApp'}
            </button>
          </div>
          {error?.id === x.id && <p className="pm-err" role="alert">{error.text}</p>}
        </div>
      ) : (
        <div key={x.id}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="hint" style={{ flex: 1, minWidth: 0, margin: 0 }}>{x.name} hasn&rsquo;t claimed their profile yet</span>
            <button type="button" className="btn sec" style={BTN} disabled={make.isPending} onClick={() => make.mutate(x)}>
              {sent.get(x.id) ? 'Send again' : 'Invite on WhatsApp'}
            </button>
          </div>
          {error?.id === x.id && <p className="r4-err" role="alert">{error.text}</p>}
        </div>
      )))}
      {ready && <InviteReadySheet look={flags.organiserMatchEventPage ? 'match' : undefined} ready={ready} onClose={() => setReady(null)} />}
    </div>
  );
}

export interface TeacherRowProps extends Omit<UnclaimedTeachersProps, 'people'> {
  person: { id: string; name: string };
  /** Saved before the sheet opened: only those can have a claim link. */
  saved: boolean;
  /** Every saved teacher on the session, from the parent: the rows then ask once between them. */
  batchIds?: string[];
  onRemove?: () => void;
}

/** New look: one merged row per teacher (face, name, sub-line, chip, Remove). Never loses Remove or the invite chip. */
export function TeacherRow(p: TeacherRowProps) {
  const qc = useQueryClient();
  const { key, q } = useUnclaimedTeacherIds(p.occurrenceId, p.batchIds ?? [p.person.id], p.saved);
  const [ready, setReady] = useState<{ name: string; message: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const make = useInviteSend({
    send: (id: string) => createTeacherClaimLink(p.occurrenceId, id),
    onDone: (l) => {
      setFailed(null);
      setReady({ name: p.person.name, message: claimMessage({ name: p.person.name, classTitle: p.classTitle, eventName: p.eventName, dateLabel: p.dateLabel, link: claimLink(l.token) }) });
      void qc.invalidateQueries({ queryKey: key });
    },
    onFail: (e) => setFailed(sendFailure(e)),
  });
  const hit = p.saved && !q.isError ? q.data?.find((r) => r.profile_id === p.person.id) : undefined;
  return (
    <div data-testid="teacher-row">
      <div className="pm-irow">
        <i className="pm-face" aria-hidden="true">{initialsOf(p.person.name)}</i>
        <span className="pm-who"><b>{p.person.name}</b>{hit && <small className="pm-sub">Profile not claimed yet</small>}</span>
        {hit && (
          <button type="button" className="pm-chip" disabled={make.isPending} onClick={() => make.mutate(p.person.id)}>
            {hit.link_sent_at ? 'Send again' : 'Invite on WhatsApp'}
          </button>
        )}
        {p.onRemove && <button type="button" className="pm-link" aria-label={`Remove ${p.person.name}`} onClick={p.onRemove}>Remove</button>}
      </div>
      {failed && <p className="pm-err" role="alert">{failed}</p>}
      {ready && <InviteReadySheet look="match" ready={ready} onClose={() => setReady(null)} />}
    </div>
  );
}
