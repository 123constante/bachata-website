import { useState } from 'react';
import {
  LEVEL_KEYS, LEVEL_LABEL, SESSION_TYPES, isEditableRole, levelsApplyTo, removePerson,
  type DraftPerson, type DraftSession, type PeopleRole,
  LIMITS, sessionMinutes,
} from '../../shared/programmeModel';
import { addRoleFor, onSessionIds, pickPerson, typeLabel } from '../../dates/dateModel';
import { PeopleGroup, type GroupPerson } from './PeopleGroup';
import { V2Sheet } from './V2Sheet';
import { V2 } from './copy';
import { ClassInvites } from './ClassInvites';
import { TeacherRow, UnclaimedTeachers } from './UnclaimedTeachers';
import { flags } from '@/lib/featureFlags';
import { SES } from './copySession';
import './sessionSheet.css';

const LEVELS = LEVEL_KEYS.filter((k) => k !== 'open_level');
const GROUP_LABEL: Record<PeopleRole, string> = { teaching: 'Teachers', djing: 'DJs' };

export interface SessionSheetProps {
  /** null = a new session. */
  row: DraftSession | null;
  /** Sessions on this screen (Remove is disabled at 1 or fewer). */
  count: number;
  ctx: 'night' | 'usual';
  /** "Thursday 26 November" for a night, "Thursday" for the usual week. */
  dayLabel: string;
  /** Night sheet only: lets a stored class invite a teacher who is not on the site (flagged). */
  invite?: { occurrenceId: string; eventName: string; dateLabel: string; canForwardItem: boolean;
    /** Every tab: shows the next date's forward invites (Resend / Remove) and offers no way to make one. */ viewOnly?: boolean };
  /** New look, edit only (a later brief wires it): lets one date be skipped or restored. Absent: no button. */
  notRunning?: { running: boolean; dateLabel: string; onToggle: (row: DraftSession) => void };
  /** New look only (a later brief wires it): the rooms of this event. Absent: no Room chips. */
  rooms?: { options: string[]; value: string | null; onChange: (room: string) => void;
    /** Set when the save cannot change a room: the other chips are disabled and this reason is shown. */ fixedWhy?: string };
  /** The save goes to the event, whose writer takes no end time. Used for a party only ("till late"); every other type needs an end. One date's writer refuses a new empty end, so there the end stays required. */
  endOptional?: boolean;
  onDone: (row: DraftSession) => void;
  onRemove: (row: DraftSession) => void;
  onClose: () => void;
}

export interface Group {
  label: string;
  /** null = show only: no picker, no Add. */
  role: PeopleRole | null;
  /** Which stored roles belong in this group. */
  match: (role: string | null) => boolean;
  /** Chips carry an x only when the group is editable. */
  editable: boolean;
  hint?: string;
}

/** The people groups a session draws: Class/Masterclass Teachers, Party DJs (+ old Dancers), Performance Dancers (show only). */
export function groupsFor(type: string | null, people: DraftPerson[] = []): Group[] {
  const role = addRoleFor(type);
  const others = (r: string | null) => !isEditableRole(r);
  if (role) {
    const g: Group = { label: GROUP_LABEL[role], role, match: (r) => r === role, editable: true };
    const oldDancers = type === 'party' && people.some((p) => !p.removed && others(p.role));
    return oldDancers ? [g, { label: 'Dancers', role: null, match: others, editable: false, hint: V2.session.partyDancers }] : [g];
  }
  if (type === 'performance') return [{ label: 'Dancers', role: null, match: others, editable: false, hint: V2.session.teamAdds }];
  return [];
}

/** What a type change would remove: people in groups the new type no longer has, plus the levels. Pure; nothing is removed here. */
export function lostOnTypeChange(row: Pick<DraftSession, 'people' | 'levels'>, type: string | null): string[] {
  const role = addRoleFor(type);
  const lost = (row.people ?? []).filter((p) => !p.removed && isEditableRole(p.role) && p.role !== role).map((p) => p.name);
  const lv = levelsApplyTo(type) ? [] : row.levels.filter((l) => l !== 'open_level');
  if (lv.length > 0) lost.push(`${lv.map((l) => LEVEL_LABEL[l as keyof typeof LEVEL_LABEL] ?? l).join(', ')} level`);
  return lost;
}

/** The sheet's time check: no start, equal, or an end before the start is a night past midnight and a problem only if that is over the writer's 12 hours. No end is one too unless `endOptional`. */
export function timesProblem(start: string, end: string, endOptional = false): boolean {
  if (!start || start === end) return true;
  if (!end) return !endOptional;
  return end < start && sessionMinutes(start, end) > LIMITS.sessionMaxMinutes;
}

/** SH-SES: add, change or remove one class or party. Controlled: it hands the finished row back and saves nothing. */
export function SessionSheetV2({ row, count, ctx, dayLabel, invite, notRunning, rooms, endOptional = false, onDone, onRemove, onClose }: SessionSheetProps) {
  const [d, setD] = useState<DraftSession>(() => row ?? { key: 'new', original: null, type: 'class', title: '', start: flags.organiserMatchEventPage ? '20:00' : '', end: flags.organiserMatchEventPage ? '21:00' : '', levels: [], removed: false, people: [] });
  const [tried, setTried] = useState(false);
  const [warnLose, setWarnLose] = useState(false);
  const [prefill, setPrefill] = useState<{ name: string; n: number } | null>(null);
  const [savedIds] = useState(() => new Set((row?.original ? (row.people ?? []) : []).filter((x) => !x.removed).map((x) => x.id)));
  const [savedTeacherIds] = useState(() => (row?.original ? (row.people ?? []) : []).filter((x) => !x.removed && x.role === 'teaching').map((x) => x.id));
  const isNew = !row;
  const locked = !!d.original; // a stored session keeps its stored type (setSessionType rule)
  const title = isNew ? V2.session.addTitle : flags.organiserMatchEventPage ? typeLabel(d.type) : d.title || typeLabel(d.type);
  const people = d.people ?? [];
  const lost = lostOnTypeChange(d, d.type);
  const skipped = !!row?.removed; // a skipped stored session: read only until it runs again
  const lastRunning = count <= 1 && !skipped;
  // A skip saves the stored session as it is, so typed edits would be dropped: say so first, never silently.
  const edited = !!row && JSON.stringify([d.title, d.start, d.end, d.levels, d.people]) !== JSON.stringify([row.title, row.start, row.end, row.levels, row.people]);
  const skipTap = (n: NonNullable<SessionSheetProps['notRunning']>) => { if (n.running && edited && !warnLose) { setWarnLose(true); return; } n.onToggle(d); };
  // Only a party may have no end. A stored row with no end keeps it while its type and start are not touched: every writer takes that back.
  const badTimes = timesProblem(d.start, d.end, (endOptional && d.type === 'party') || (!!row && !row.end && d.type === row.type && d.start === row.start));
  const timesWords = !d.start ? V2.session.startMissing : !d.end && !(endOptional && d.type === 'party') ? V2.session.endMissing : V2.session.endsBefore;
  const err = tried && badTimes;

  const setType = (t: string) => { if (!locked) setD((r) => ({ ...r, type: t })); };
  const toggle = (l: string) => setD((r) => ({ ...r, levels: r.levels.includes(l) ? r.levels.filter((x) => x !== l) : [...r.levels, l] }));
  const done = () => {
    if (badTimes) { setTried(true); return; }
    let out = d;
    const role = addRoleFor(d.type);
    for (let i = (out.people ?? []).length - 1; i >= 0; i -= 1) {
      const p = (out.people ?? [])[i];
      if (!p.removed && isEditableRole(p.role) && p.role !== role) out = removePerson(out, i);
    }
    out = { ...out, title: d.title.trim() || typeLabel(d.type), levels: levelsApplyTo(d.type) ? d.levels : [] };
    onDone(out);
  };

  const people_ = (
    <>
      {groupsFor(d.type, people).map((g) => {
        const shown: GroupPerson[] = [];
        const idx = new Map<string, number>();
        people.forEach((p, i) => {
          if (p.removed || !g.match(p.role)) return;
          idx.set(p.id, i);
          shown.push({ id: p.id, name: p.name, canRemove: g.editable && isEditableRole(p.role) });
        });
        const orig = d.original as Record<string, unknown> | null;
        const item = orig && typeof orig.series_item_id === 'string' ? orig.series_item_id : invite?.viewOnly && orig && typeof orig.id === 'string' ? orig.id : null;
        const added = d.original && typeof d.original.added_session_id === 'string' ? d.original.added_session_id : null;
        const showInvites = flags.organiserClassInvites && !!invite && !!d.original && g.role === 'teaching' && (item !== null || added !== null);
        const invitesNode = showInvites && invite ? (
          <ClassInvites occurrenceId={invite.occurrenceId} itemId={item} addedId={added} classTitle={d.title.trim() || typeLabel(d.type)}
            eventName={invite.eventName} dateLabel={invite.dateLabel} canForward={invite.canForwardItem && item !== null} prefill={prefill} viewOnly={invite.viewOnly} />
        ) : null;
        const group = (
          <PeopleGroup
            key={g.label}
            label={g.label}
            people={shown}
            role={g.role}
            hint={g.hint}
            onIds={onSessionIds(d)}
            onAdd={(p) => setD((r) => pickPerson(r, p))}
            onRemove={(id) => setD((r) => { const i = (r.people ?? []).findIndex((p) => p.id === id); return i < 0 ? r : removePerson(r, i); })}
            look={flags.organiserMatchEventPage ? 'match' : undefined}
            renderPerson={flags.organiserMatchEventPage && showInvites && invite && !invite.viewOnly ? (gp) => (
              <TeacherRow occurrenceId={invite.occurrenceId} classTitle={d.title.trim() || typeLabel(d.type)} eventName={invite.eventName} dateLabel={invite.dateLabel}
                person={{ id: gp.id, name: gp.name }} saved={savedIds.has(gp.id)} batchIds={savedTeacherIds}
                onRemove={gp.canRemove ? () => setD((r) => { const i = (r.people ?? []).findIndex((p) => p.id === gp.id); return i < 0 ? r : removePerson(r, i); }) : undefined} />
            ) : undefined}
            beforeAdd={flags.organiserMatchEventPage ? invitesNode : undefined}
            onInvite={showInvites && !invite?.viewOnly ? (name) => setPrefill((c) => ({ name, n: (c?.n ?? 0) + 1 })) : undefined}
          />
        );
        if (!showInvites || !invite) return group;
        return (
          <div key={g.label}>
            {group}
            {!flags.organiserMatchEventPage && <UnclaimedTeachers occurrenceId={invite.occurrenceId} classTitle={d.title.trim() || typeLabel(d.type)} eventName={invite.eventName} dateLabel={invite.dateLabel}
              people={shown.filter((s) => savedIds.has(s.id)).map((s) => ({ id: s.id, name: s.name }))} />}
            {!flags.organiserMatchEventPage && invitesNode}
          </div>
        );
      })}
    </>
  );
  if (flags.organiserMatchEventPage) {
    const chips = (
      <div className="ses-grp">
        <span className="flab">{V2.session.type}</span>
        <div className="chipsw">
          {SESSION_TYPES.map((t) => (
            <button type="button" key={t} className="tchip" aria-pressed={d.type === t} disabled={locked && d.type !== t} onClick={() => setType(t)}>{typeLabel(t)}</button>
          ))}
        </div>
      </div>
    );
    return (
      <V2Sheet open title={title} onClose={onClose} closeWord={SES.close} className="ses-sheet">
        {(isNew || !locked) && chips}
        <div>
          <label className="flab" htmlFor="ses-title">{SES.name}</label>
          <input id="ses-title" className="ses-fld" type="text" disabled={skipped} value={d.title} placeholder={d.type === 'party' ? SES.namePhParty : SES.namePhOther} onChange={(e) => setD((r) => ({ ...r, title: e.target.value }))} />
        </div>
        <div className="two">
          <div>
            <label className="flab" htmlFor="ses-start">{V2.session.starts}</label>
            <input id="ses-start" className="ses-fld" type="time" disabled={skipped} value={d.start} onChange={(e) => setD((r) => ({ ...r, start: e.target.value }))} />
          </div>
          <div>
            <label className="flab" htmlFor="ses-end">{V2.session.ends}</label>
            <input id="ses-end" className="ses-fld" type="time" disabled={skipped} value={d.end} onChange={(e) => setD((r) => ({ ...r, end: e.target.value }))} />
          </div>
        </div>
        {err && <p className="ses-alert" role="alert">{timesWords}</p>}
        {rooms && rooms.options.length > 0 && !(!isNew && rooms.value === null && !!rooms.fixedWhy) && (
          <div className="ses-grp">
            <span className="flab">{SES.room}</span>
            <div className="chipsw">
              {rooms.options.map((r) => (
                <button type="button" key={r} className="tchip" aria-pressed={rooms.value === r} disabled={skipped || (!!rooms.fixedWhy && rooms.value !== r)} onClick={() => rooms.onChange(r)}>{r}</button>
              ))}
            </div>
            {rooms.fixedWhy && rooms.options.some((r) => r !== rooms.value) && <p className="ses-why">{rooms.fixedWhy}</p>}
          </div>
        )}
        {levelsApplyTo(d.type) && (
          <div className="ses-grp">
            <span className="flab">{V2.session.level}</span>
            <div className="chipsw">
              {LEVELS.map((l) => (
                <button type="button" key={l} className="tchip" aria-pressed={d.levels.includes(l)} disabled={skipped} onClick={() => toggle(l)}>{LEVEL_LABEL[l]}</button>
              ))}
            </div>
          </div>
        )}
        <fieldset disabled={skipped} style={{ display: 'contents' }}>{people_}</fieldset>
        {lost.length > 0 && <p className="ses-why">{V2.session.willRemove(lost.join(', '))}</p>}
        {!isNew && ctx === 'night' && <p className="ses-why">{SES.changesOnly(dayLabel)}</p>}
        <button type="button" className="ses-main" disabled={skipped} onClick={done}>{isNew ? SES.addIt : SES.publish}</button>
        {skipped && <p className="ses-why">{SES.skippedWhy}</p>}
        {warnLose && edited && <p className="ses-why" role="alert">{SES.loseEdits}</p>}
        {!isNew && notRunning && (
          <button type="button" className="ses-ghost" disabled={notRunning.running && lastRunning} onClick={() => skipTap(notRunning)}>{notRunning.running ? SES.notRunning(notRunning.dateLabel) : SES.runningAgain(notRunning.dateLabel)}</button>
        )}
        {!isNew && (
          <>
            {!(flags.organiserMatchEventPage && notRunning) && (
              <button type="button" className="ses-quiet" disabled={lastRunning || skipped} onClick={() => onRemove(d)}>{V2.session.removeThis}</button>
            )}
            {lastRunning && <p className="ses-why">{V2.session.needOne}</p>}
          </>
        )}
      </V2Sheet>
    );
  }

  return (
    <V2Sheet open title={title} onClose={onClose}>
      <label className="flab" htmlFor="ses-title">{V2.session.titleLabel}</label>
      <input id="ses-title" className="fld" type="text" value={d.title} placeholder={V2.session.titlePh} onChange={(e) => setD((r) => ({ ...r, title: e.target.value }))} />
      <div className="flab">{V2.session.type}</div>
      <div className="chipsw">
        {SESSION_TYPES.map((t) => (
          <button type="button" key={t} className={`tchip${d.type === t ? ' on' : ''}`} aria-pressed={d.type === t} disabled={locked && d.type !== t} onClick={() => setType(t)}>{typeLabel(t)}</button>
        ))}
      </div>
      <div className="two">
        <div>
          <label className="flab" htmlFor="ses-start">{V2.session.starts}</label>
          <input id="ses-start" className="fld" type="time" value={d.start} onChange={(e) => setD((r) => ({ ...r, start: e.target.value }))} />
        </div>
        <div>
          <label className="flab" htmlFor="ses-end">{V2.session.ends}</label>
          <input id="ses-end" className="fld" type="time" value={d.end} onChange={(e) => setD((r) => ({ ...r, end: e.target.value }))} />
        </div>
      </div>
      {err && <p className="err" role="alert">{timesWords}</p>}
      {levelsApplyTo(d.type) && (
        <>
          <div className="flab">{V2.session.level}</div>
          <div className="chipsw">
            {LEVELS.map((l) => (
              <button type="button" key={l} className={`tchip${d.levels.includes(l) ? ' on' : ''}`} aria-pressed={d.levels.includes(l)} onClick={() => toggle(l)}>{LEVEL_LABEL[l]}</button>
            ))}
          </div>
        </>
      )}
      {people_}
      {lost.length > 0 && <p className="warn">{V2.session.willRemove(lost.join(', '))}</p>}
      <button type="button" className="btn pri" onClick={done}>{V2.session.done}</button>
      {row && (
        <>
          <button type="button" className="btn dan" disabled={count <= 1 || !!row?.removed} onClick={() => onRemove(d)}>{V2.session.removeThis}</button>
          {count <= 1 && <p className="hint">{V2.session.needOne}</p>}
        </>
      )}
    </V2Sheet>
  );
}
