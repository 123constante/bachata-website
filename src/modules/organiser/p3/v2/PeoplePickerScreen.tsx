import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { PEOPLE_SEARCH_MIN } from '@/modules/organiser/shared/selfServeApi';
import type { PeopleRole } from '@/modules/organiser/shared/programmeModel';
import { browsePickerRows, browseQueryKey, pickerQueryKey, searchPickerRows, type PickerRow } from '@/modules/organiser/dates/peoplePicker';
import { fetchAllTeacherRows, groupTeachers, teacherListQueryKey } from '@/modules/organiser/dates/teacherList';
import { flags } from '@/lib/featureFlags';
import '@/modules/organiser/p3/v2/people.css';

/** Copy for the people picker lives here (organiserPeoplePicker flag). */
export const PICKER_COPY = {
  back: '‹ Back',
  searchPh: 'Search by name',
  noResults: 'No one found for that name.',
  failed: 'Could not load the names. Check your connection and try again.',
  retry: 'Try again',
  title: (word: string) => `Add a ${word}`,
  addRow: (word: string) => `+ Add a ${word}`,
  team: 'On your team',
  allTeachers: 'All teachers',
  inviteRow: (name: string) => `+ Invite \u201c${name}\u201d on WhatsApp`,
  inviteHint: 'Not on the site yet? They join from your link.',
};

const RETRY = { minHeight: 44, padding: '0 16px', border: '1px solid #CFCFCF', borderRadius: 10, background: '#FFFFFF', color: '#1A1A1A', fontSize: 15, fontWeight: 600 } as const;

/** Words only the new look (flag organiserMatchEventPage) uses. */
const PM_COPY = {
  back: '\u2039 Back',
  inviteRow: (name: string) => `+ Invite \u201c${name}\u201d on WhatsApp`,
};

/** The role word the group's rows use: teacher, DJ, MC, performer, dancer. */
const ROLE_WORD: Record<string, string> = { teaching: 'teacher', djing: 'DJ', mc: 'MC', performing: 'performer' };
export const roleWord = (role: PeopleRole) => ROLE_WORD[role] ?? 'dancer';

const COLOURS = ['#C2410C', '#0F766E', '#4338CA', '#A21CAF', '#B45309', '#1D4ED8', '#BE123C', '#15803D'];
/** Same person, same colour: a stable hash of the id. */
export const avatarColour = (id: string) => {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return COLOURS[h % COLOURS.length];
};
export const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
};

/** Round avatar: the photo, else coloured initials. */
export function Avatar({ id, name, url, size }: { id: string; name: string; url: string | null; size: number }) {
  const box = { width: size, height: size, borderRadius: '50%', flex: 'none' as const };
  if (url) return <img src={url} alt="" loading="lazy" style={{ ...box, objectFit: 'cover' }} data-testid="avatar-photo" />;
  return (
    <span aria-hidden="true" data-testid="avatar-initials" style={{ ...box, background: avatarColour(id), color: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(size * 0.4), fontWeight: 600 }}>
      {initialsOf(name)}
    </span>
  );
}

/** NEW (B): where adding a person by name has got to. */
export type AddState = 'idle' | 'saving' | 'failed' | 'offline';
const ADD = {
  row: (name: string, word: string) => `+ Add \u201c${name}\u201d as a new ${word}`,
  hint: 'Name only. They show on the line-up, with no profile page yet.',
  same: 'Already on the site with that name. Is it one of these?',
  anyway: (word: string) => `No, add a new ${word}`,
  saving: 'Adding\u2026',
  failed: 'Could not add them. The name is still here. Tap to try again.',
  offline: 'No signal. The name is still here.',
};

export interface PeoplePickerScreenProps {
  role: PeopleRole;
  onIds: ReadonlySet<string>;
  onPick: (row: PickerRow) => void;
  onBack: () => void;
  /** NEW (B): admin only. Absent = no add row, as for every organiser. */
  onAdd?: (name: string) => void;
  addState?: AddState;
  /** The name `addState` and `sameNames` are about. */
  addName?: string;
  /** The second tap: a new person although the name is taken. */
  onAddAnyway?: (name: string) => void;
  /** The server's own same-name people. */
  sameNames?: PickerRow[];
  /** The search box as it opens. */
  initialTerm?: string;
  /** Teachers already on this page's team (listed first when the search is empty). */
  teamIds?: ReadonlySet<string>;
  /** Set when the class can invite someone not on the site: a typed search ends with an invite row (flag organiserClassInvites). */
  onInvite?: (name: string) => void;
  /** 'match' = the new night-page look (needs flag organiserMatchEventPage too). Other callers keep today's look. */
  look?: 'match';
}

/** Full-screen search. Height follows the visual viewport so the keyboard never covers a row. */
export function PeoplePickerScreen({ role, onIds, onPick, onBack, teamIds, onInvite, look, onAdd: addAny, addState: addNow = 'idle', addName, onAddAnyway, sameNames, initialTerm = '' }: PeoplePickerScreenProps) {
  const [term, setTerm] = useState(initialTerm);
  const [h, setH] = useState<number | null>(() => (typeof window !== 'undefined' ? window.visualViewport?.height ?? null : null));
  const input = useRef<HTMLInputElement>(null);
  const t = term.trim();
  const ready = t.length >= PEOPLE_SEARCH_MIN;
  // The server's own rule for a name; a failure belongs to the name it was sent for.
  const onAdd = /\p{L}/u.test(t) && t.length <= 80 && !/[<>]/.test(t) ? addAny : undefined;
  const addState = addNow === 'saving' || !addName || addName === t ? addNow : 'idle';
  const q = useQuery({ queryKey: pickerQueryKey(role, t), queryFn: () => searchPickerRows(t, role), enabled: ready, staleTime: 60_000 });
  const rows = ready ? (q.data ?? []).filter((r) => !onIds.has(r.id)) : [];
  // New look + DJ: list every DJ before 2 characters are typed (one character filters the list).
  const browseMode = look === 'match' && flags.organiserMatchEventPage && role === 'djing';
  const browse = useQuery({ queryKey: browseQueryKey(role), queryFn: () => browsePickerRows(role), enabled: browseMode && !ready, staleTime: 5 * 60_000, retry: false });
  const browsed = browseMode && !ready
    ? (browse.data ?? []).filter((r) => !onIds.has(r.id) && (t === '' || r.name.toLowerCase().includes(t.toLowerCase())))
    : [];
  const word = roleWord(role);
  const listMode = flags.organiserPickerList && role === 'teaching';
  const all = useQuery({ queryKey: teacherListQueryKey, queryFn: fetchAllTeacherRows, enabled: listMode && t.length === 0, staleTime: 5 * 60_000 });
  const groups = listMode && t.length === 0 ? groupTeachers(all.data ?? [], teamIds ?? new Set(), onIds) : null;
  // A read that failed, or is paused offline with nothing cached, is not "No one found".
  const broke = (r: { data?: unknown; isError: boolean; isPaused: boolean }) => !r.data && (r.isError || r.isPaused);
  const searchFailed = ready && broke(q);
  const browseFailed = browseMode && !ready && broke(browse);
  const allFailed = listMode && t.length === 0 && broke(all);
  const failed = searchFailed || browseFailed || allFailed;
  const retry = () => {
    if (searchFailed) void q.refetch();
    if (browseFailed) void browse.refetch();
    if (allFailed) void all.refetch();
  };
  const showRow = (r: PickerRow) => (
    <button type="button" role="option" aria-selected={false} key={r.id} onClick={() => onPick(r)}
      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 52, padding: '8px 12px', border: 0, borderTop: '1px solid #E9E9E9', background: '#FFFFFF', textAlign: 'left' }}>
      <Avatar id={r.id} name={r.name} url={r.avatarUrl} size={36} />
      <b style={{ fontSize: 15, fontWeight: 600 }}>{r.name}</b>
    </button>
  );
  const head = (text: string) => <div role="presentation" style={{ padding: '8px 12px', fontSize: 13, fontWeight: 600, color: '#6B6B6B' }}>{text}</div>;

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const on = () => setH(vv.height);
    vv.addEventListener('resize', on);
    return () => vv.removeEventListener('resize', on);
  }, []);

  // NEW (B): same name already there = show it first; adding then needs a second tap.
  const [sameAsked, setSameAsked] = useState(false);
  // Set while rendering, not in an effect: a new search forgets the warning, the server's same names raise it.
  const [askedAt, setAskedAt] = useState(t);
  const told = addName === t ? sameNames : undefined;
  if (askedAt !== t) { setAskedAt(t); setSameAsked(false); }
  else if (told?.length && !sameAsked) setSameAsked(true);
  const same = rows.filter((r) => r.name.trim().toLowerCase() === t.toLowerCase());
  const addRow = onAdd && ready && !q.isLoading && !searchFailed && (
    <>
      {sameAsked && <p className="pm-why" role="alert">{ADD.same}</p>}
      {(addState === 'failed' || addState === 'offline') && <p className="pm-why" role="alert">{addState === 'failed' ? ADD.failed : ADD.offline}</p>}
      <button type="button" className="pm-row pm-invite" data-testid="picker-add-row" disabled={addState === 'saving'} aria-busy={addState === 'saving'}
        onClick={() => { if (same.length > 0 && !sameAsked) setSameAsked(true); else (sameAsked && onAddAnyway ? onAddAnyway : onAdd)(t); }}>
        <b>{addState === 'saving' ? ADD.saving : sameAsked ? ADD.anyway(word) : ADD.row(t, word)}</b>
        <small>{ADD.hint}</small>
      </button>
    </>
  );

  if (look === 'match' && flags.organiserMatchEventPage) {
    const face = (r: PickerRow) => (r.avatarUrl
      ? <i className="pm-face"><img src={r.avatarUrl} alt="" loading="lazy" /></i>
      : <i className="pm-face" aria-hidden="true">{initialsOf(r.name)}</i>);
    const mRow = (r: PickerRow) => (
      <button type="button" role="option" aria-selected={false} className="pm-row" key={r.id} onClick={() => onPick(r)}>
        {face(r)}<span><b>{r.name}</b></span>
      </button>
    );
    return createPortal(
      <div role="dialog" aria-modal="true" aria-label={PICKER_COPY.title(word)} data-testid="people-picker" className="pm-picker"
        style={{ position: 'fixed', top: 0, left: 0, right: 0, height: h ? `${h}px` : '100dvh', zIndex: 1000, display: 'flex', flexDirection: 'column' }}>
        <div className="pm-head">
          <button type="button" className="pm-back" onClick={onBack}>{PM_COPY.back}</button>
          <b className="pm-title">{PICKER_COPY.title(word)}</b>
        </div>
        <div className="pm-find">
          <input ref={input} type="text" value={term} aria-label="Search by name" placeholder={PICKER_COPY.searchPh} onChange={(e) => setTerm(e.target.value)} />
        </div>
        <div role="listbox" aria-label="Results" className="pm-hits">
          {groups && (
            <>
              {groups.team.length > 0 && <>{<div role="presentation" className="pm-why">{PICKER_COPY.team}</div>}{groups.team.map(mRow)}</>}
              {groups.all.length > 0 && <>{groups.team.length > 0 && <div role="presentation" className="pm-why">{PICKER_COPY.allTeachers}</div>}{groups.all.map(mRow)}</>}
            </>
          )}
          {failed && (
            <div role="alert" data-testid="picker-failed">
              <p className="pm-why">{PICKER_COPY.failed}</p>
              <button type="button" onClick={retry} style={RETRY}>{PICKER_COPY.retry}</button>
            </div>
          )}
          {ready && !q.isLoading && !searchFailed && rows.length === 0 && <p className="pm-why">{PICKER_COPY.noResults}</p>}
          {rows.map(mRow)}
          {told?.filter((m) => !onIds.has(m.id) && !rows.some((r) => r.id === m.id)).map(mRow)}
          {browsed.map(mRow)}
          {addRow}
          {onInvite && ready && !q.isLoading && !searchFailed && (
            <button type="button" role="option" aria-selected={false} className="pm-row pm-invite" data-testid="picker-invite-row" onClick={() => onInvite(t)}>
              <b>{PM_COPY.inviteRow(t)}</b>
              <small>{PICKER_COPY.inviteHint}</small>
            </button>
          )}
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={PICKER_COPY.title(word)} data-testid="people-picker"
      style={{ position: 'fixed', top: 0, left: 0, right: 0, height: h ? `${h}px` : '100dvh', zIndex: 1000, background: '#FFFFFF', color: '#1A1A1A', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', minHeight: 56, padding: '0 12px', borderBottom: '1px solid #E9E9E9' }}>
        <button type="button" onClick={onBack} style={{ minWidth: 64, minHeight: 44, border: 0, background: 'none', color: '#C2410C', fontSize: 16, textAlign: 'left' }}>{PICKER_COPY.back}</button>
        <b style={{ flex: 1, textAlign: 'center', fontSize: 16, marginRight: 64 }}>{PICKER_COPY.title(word)}</b>
      </div>
      <div style={{ padding: 12 }}>
        <input ref={input} type="text" className="fld" value={term} aria-label="Search by name" placeholder={PICKER_COPY.searchPh}
          onChange={(e) => setTerm(e.target.value)} style={{ width: '100%', minHeight: 46, fontSize: 16, padding: '0 12px', color: '#1A1A1A', background: '#FFFFFF' }} />
      </div>
      <div role="listbox" aria-label="Results" style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {groups && (
          <>
            {groups.team.length > 0 && <>{head(PICKER_COPY.team)}{groups.team.map(showRow)}</>}
            {groups.all.length > 0 && <>{head(PICKER_COPY.allTeachers)}{groups.all.map(showRow)}</>}
          </>
        )}
        {failed && (
          <div role="alert" data-testid="picker-failed" style={{ padding: '0 12px' }}>
            <p style={{ color: '#6B6B6B', fontSize: 15 }}>{PICKER_COPY.failed}</p>
            <button type="button" onClick={retry} style={RETRY}>{PICKER_COPY.retry}</button>
          </div>
        )}
        {ready && !q.isLoading && !searchFailed && rows.length === 0 && <p style={{ padding: '0 12px', color: '#6B6B6B', fontSize: 15 }}>{PICKER_COPY.noResults}</p>}
        {listMode ? rows.map(showRow) : rows.map((r) => (
          <button type="button" role="option" aria-selected={false} key={r.id} onClick={() => onPick(r)}
            style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 52, padding: '8px 12px', border: 0, borderTop: '1px solid #E9E9E9', background: '#FFFFFF', textAlign: 'left' }}>
            <Avatar id={r.id} name={r.name} url={r.avatarUrl} size={36} />
            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <b style={{ fontSize: 15, fontWeight: 600 }}>{r.name}</b>
              <span style={{ fontSize: 13, color: '#6B6B6B' }}>{r.sublabel}</span>
            </span>
          </button>
        ))}
        {onInvite && ready && !q.isLoading && !searchFailed && (
          <button type="button" role="option" aria-selected={false} data-testid="picker-invite-row" onClick={() => onInvite(t)}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', width: '100%', minHeight: 56, padding: '8px 12px', border: 0, borderTop: '1px solid #E9E9E9', background: '#FFFFFF', textAlign: 'left' }}>
            <b style={{ fontSize: 15, fontWeight: 600, color: '#C2410C' }}>{PICKER_COPY.inviteRow(t)}</b>
            <span style={{ fontSize: 13, color: '#6B6B6B' }}>{PICKER_COPY.inviteHint}</span>
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
