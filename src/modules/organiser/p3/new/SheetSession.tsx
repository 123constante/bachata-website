import { useState, type ReactNode } from 'react';
import { mins, timeWord } from '../model/time';
import { LEVEL_KEYS, LEVEL_LABEL, LIMITS, SESSION_TYPES, TYPE_LABEL, levelsApplyTo, sessionMinutes } from '../../shared/programmeModel';
import { addRoleFor, typeLabel } from '../../dates/dateModel';
import { emptyForm, everyAdd, type SessForm } from '../data/sessions';
import { parseTree } from '../../events/programmeSeriesModel';
import { PeopleGroup } from '../v2/PeopleGroup';
import { V2 } from '../v2/copy';
import { flags } from '@/lib/featureFlags';
import { PEOPLE_PER_SESSION_MAX } from './model';
import type { SheetProps } from './sheetsNameDate';
import './sheetsC.css';

const LEVELS = LEVEL_KEYS.filter((k) => k !== 'open_level');
/** A session nobody has touched: every field empty or default. Adding a real one replaces these, so the page is not left with a blank row; one with ANY content stays. */
export const untouched = (s: SessForm) => !s.start && !s.end && !(s.people ?? []).length && (!(s.title ?? '').trim() || s.title === TYPE_LABEL[s.type ?? 'class']) && !(s.levels ?? []).length;
/** Only a start AND an end that disagree are a problem; an empty end is allowed here (go-live still asks for it). */
export const endsBeforeStart = (s: { start: string; end: string }) => !!s.start && !!s.end && (s.start === s.end || (s.end < s.start && sessionMinutes(s.start, s.end) > LIMITS.sessionMaxMinutes));

/** What a session is called on the page and in its sheet: its own title, else its type's word. */
export const sessionName = (s: Pick<SessForm, 'title' | 'type'>) => s.title.trim() || TYPE_LABEL[s.type ?? ''] || 'Session';

/** Session sheet: edits a local copy. "Add it" writes the draft (one session appended); Close discards. With `index` it edits (Done) or removes (Remove this one) that one session of the draft instead. */
export function SheetSession({ draft, commit, close, index = null }: SheetProps & { index?: number | null }) {
  const editing = index !== null ? draft.sessions[index] ?? null : null;
  const [s, setS] = useState<SessForm>(() => (editing ? { ...editing } : { ...emptyForm('class'), title: '' }));
  const [tried, setTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const people = s.people ?? [];
  const full = people.length >= PEOPLE_PER_SESSION_MAX;
  const teachersOn = flags.organiserPeoplePicker && flags.organiserP3;
  const role = addRoleFor(s.type);
  const set = (patch: Partial<SessForm>) => { setProblem(null); setS((x) => ({ ...x, ...patch })); };
  const toggle = (l: string) => set({ levels: s.levels.includes(l) ? [] : [l] });
  const noStart = tried && !s.start;
  const bad = endsBeforeStart(s);
  const pickType = (t: string) => set({ type: t, levels: levelsApplyTo(t) ? s.levels : [], people: people.filter((p) => p.role === addRoleFor(t)) });
  const done = () => {
    if (!s.start) { setTried(true); return; }
    if (bad) return;
    if (!s.end) { setProblem('Add the end time.'); return; }
    const row: SessForm = { ...s, title: s.title.trim() || TYPE_LABEL[s.type ?? ''] || '', levels: levelsApplyTo(s.type) ? s.levels : [] };
    const why = everyAdd(parseTree(null), row).problem;
    if (why) { setProblem(why); return; }
    if (editing && index !== null) commit((d) => (d.sessions[index] ? { ...d, sessions: d.sessions.map((x, i) => (i === index ? { ...x, ...row } : x)) } : d));
    else commit((d) => ({ ...d, sessions: [...d.sessions.filter((x) => !untouched(x)), row] }));
    close();
  };
  const remove = () => {
    if (index !== null) commit((d) => (d.sessions[index] ? { ...d, sessions: d.sessions.filter((_, i) => i !== index) } : d));
    close();
  };
  void draft;
  return (
    <>
      <header className="nns-head"><b>{editing ? sessionName(editing) : 'Add a class or party'}</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
      <div className="nnc-grp">
        <span className="nnc-lab">Type</span>
        <div className="nnc-chips">
          {SESSION_TYPES.map((t) => <button key={t} type="button" className="nns-chip" aria-pressed={s.type === t} onClick={() => pickType(t)} data-testid={`nns-type-${t}`}>{typeLabel(t)}</button>)}
        </div>
      </div>
      <label>Name
        <input className="nnc-in" type="text" maxLength={120} value={s.title} placeholder={TYPE_LABEL[s.type ?? ''] ?? ''} onChange={(e) => set({ title: e.target.value })} data-testid="nns-sess-title" />
      </label>
      <div className="nnc-two">
        <label>Starts
          <input className="nnc-in" type="time" value={s.start} onChange={(e) => set({ start: e.target.value })} data-testid="nns-sess-start" />
        </label>
        <label>Ends (you can leave this)
          <input className="nnc-in" type="time" value={s.end} onChange={(e) => set({ end: e.target.value })} data-testid="nns-sess-end" />
        </label>
      </div>
      {noStart && <p className="nns-bad" role="alert" data-testid="nns-sess-nostart">Add the start time.</p>}
      {bad && <p className="nns-bad" role="alert" data-testid="nns-sess-bad">{V2.session.endsBefore}</p>}
      {problem && <p className="nns-bad" role="alert" data-testid="nns-sess-problem">{problem}</p>}
      {levelsApplyTo(s.type) && (
        <div className="nnc-grp">
          <span className="nnc-lab">Level</span>
          <div className="nnc-chips">
            {LEVELS.map((l) => <button key={l} type="button" className="nns-chip" aria-pressed={s.levels.includes(l)} onClick={() => toggle(l)}>{LEVEL_LABEL[l]}</button>)}
          </div>
        </div>
      )}
      {teachersOn && role && (
        <div className="nnc-grp nnc-people" data-testid="nns-sess-people">
          <PeopleGroup
            label={role === 'djing' ? 'DJs' : 'Teachers'}
            people={people.map((p) => ({ id: p.profileId, name: p.name, canRemove: true }))}
            role={full ? null : role}
            hint={full ? `Up to ${PEOPLE_PER_SESSION_MAX} people on a session.` : undefined}
            onIds={new Set(people.map((p) => p.profileId))}
            onAdd={(p) => set({ people: [...people, { profileId: p.id, name: p.name, role: role ?? 'teaching' }] })}
            onRemove={(id) => set({ people: people.filter((p) => p.profileId !== id) })}
          />
        </div>
      )}
      <button type="button" className="nns-main" onClick={done} data-testid="nns-done">{editing ? 'Done' : 'Add it'}</button>
      {editing && <button type="button" className="nns-quiet" onClick={remove} data-testid="nns-remove">Remove this one</button>}
    </>
  );
}

/** Minutes from the evening's start; an end at or before the start is the next day. No end counts as one minute, so only a same-time start sits beside it. */
function spanOf(s: SessForm): [number, number] {
  const a = mins(s.start);
  if (!s.end) return [a, a + 1];
  const b = mins(s.end);
  return [a, b > a ? b : b + 1440];
}

interface Item { s: SessForm; i: number; a: number; b: number }
interface Slot { items: Item[]; a: number; b: number }

/** The sessions the page shows, grouped into rows: sorted by start; one that starts before the row's latest end joins it. Untouched blank rows are hidden; a touched one with no start comes last, one per row. */
export function timelineRows(sessions: readonly SessForm[], keep?: (index: number) => boolean): Slot[] {
  const shown = sessions.map((s, i) => ({ s, i })).filter((x) => !untouched(x.s) || !!keep?.(x.i));
  const timed: Item[] = shown.filter((x) => x.s.start).map((x) => ({ ...x, a: spanOf(x.s)[0], b: spanOf(x.s)[1] })).sort((p, q) => p.a - q.a || p.i - q.i);
  const rows: Slot[] = [];
  for (const it of timed) {
    const last = rows[rows.length - 1];
    if (last && it.a < last.b) { last.items.push(it); last.b = Math.max(last.b, it.b); } else rows.push({ items: [it], a: it.a, b: it.b });
  }
  for (const x of shown.filter((y) => !y.s.start)) rows.push({ items: [{ ...x, a: -1, b: -1 }], a: -1, b: -1 });
  return rows;
}

export interface TimelineMark { room?: string | null; thisWeek?: boolean; out?: boolean; /** What this class still needs: the block turns red and says it. */ problem?: string | null }

/** The sessions of the night as blocks beside their start times. Tap one to open it; `disabled` blocks that. */
export function NightTimeline({ sessions, onOpen, disabled = false, person, mark }: { sessions: readonly SessForm[]; /** Night page, new look only: per-session room, "This week" tag and not-running state. Absent (the create flow): nothing changes. */ mark?: (index: number) => TimelineMark; onOpen: (index: number) => void; disabled?: boolean; /** Draws one person under a block (face and tag); absent = the plain name pill. */ person?: (p: { profileId: string; name: string; role: string }, s: SessForm) => ReactNode }) {
  const rows = timelineRows(sessions, (i) => !!mark?.(i)?.problem);
  if (!rows.length) return null;
  const ordered = rows.flatMap((r) => r.items);
  const tail = ordered.filter((x) => x.s.start).pop();
  const latest = rows.filter((r) => r.a >= 0).reduce((m, r) => Math.max(m, r.b), 0);
  const lateEnd = !!tail && !tail.s.end;
  const endItem = ordered.filter((x) => x.s.end && x.s.start).sort((p, q) => q.b - p.b)[0];
  const endWord = lateEnd ? 'late' : endItem && endItem.b === latest ? timeWord(endItem.s.end) : null;
  return (
    <div className="nnt-wrap" data-testid="nn-timeline">
      {rows.map((r) => (
        <div className="nnt-slot" key={r.items[0].i} data-testid="nn-slot">
          <time className="nnt-time">{r.a >= 0 ? timeWord(r.items[0].s.start) : ''}</time>
          <div className="nnt-cols">
            {r.items.map(({ s, i, a, b }) => {
              const level = levelsApplyTo(s.type) && s.levels[0] ? LEVEL_LABEL[s.levels[0] as keyof typeof LEVEL_LABEL] ?? s.levels[0] : null;
              const mk = mark?.(i);
              const line = [s.end ? `to ${timeWord(s.end)}` : s.start ? 'till late' : '', level, mk?.room].filter(Boolean).join(' \u00b7 ');
              const h = a < 0 ? 80 : Math.min(128, Math.max(80, (b - a) * 1.2));
              return (
                <div key={i} className={s.type === 'party' ? 'nnt-block nnt-party' : 'nnt-block'} style={mk?.out ? { minHeight: h, background: 'rgb(247, 244, 241)', color: 'rgb(107, 95, 87)' } : { minHeight: h }} data-testid="nn-block" data-left={mk?.problem ? `class:${i}` : undefined}>
                  <button type="button" className="nnt-open" onClick={() => onOpen(i)} disabled={disabled} data-testid={`nn-block-${i}`}>
                    {mk?.thisWeek && <i className="nnt-mine" data-testid="nn-this-week" style={{ alignSelf: 'flex-start', font: '700 11px/14.85px "Inter Variable", system-ui, sans-serif', color: 'rgb(185, 72, 26)', background: '#fff', borderRadius: 99, padding: '2px 8px', fontStyle: 'normal' }}>This week</i>}
                    <b style={mk?.out ? { textDecoration: 'line-through' } : undefined}>{sessionName(s)}</b>
                    {mk?.out && <span data-testid="nn-not-on" style={{ font: '400 14px/18.9px "Inter Variable", system-ui, sans-serif' }}>Not on this week</span>}
                    {line && <small>{line}</small>}
                    {mk?.problem && <em className="nnt-left">{mk.problem}</em>}
                  </button>
                  {!mk?.out && (s.people ?? []).length > 0 && <span className="nnt-people">{(s.people ?? []).map((p) => (person ? <span key={p.profileId}>{person(p, s)}</span> : <i key={p.profileId} className="nnt-pill">{p.name}</i>))}</span>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {endWord && <div className="nnt-slot nnt-last" data-testid="nn-last"><time className="nnt-time">{endWord}</time><span /></div>}
    </div>
  );
}
