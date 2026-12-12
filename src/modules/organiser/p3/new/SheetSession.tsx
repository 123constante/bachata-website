import { useState } from 'react';
import { LEVEL_KEYS, LEVEL_LABEL, SESSION_TYPES, TYPE_LABEL, levelsApplyTo } from '../../shared/programmeModel';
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
const untouched = (s: SessForm) => !s.start && !s.end && !(s.people ?? []).length && (!(s.title ?? '').trim() || s.title === TYPE_LABEL[s.type ?? 'class']) && !(s.levels ?? []).length && (!s.type || s.type === 'class');
/** Only a start AND an end that disagree are a problem; an empty end is allowed here (go-live still asks for it). */
export const endsBeforeStart = (s: { start: string; end: string }) => !!s.start && !!s.end && (s.start === s.end || (s.end < s.start && s.end >= '06:00'));

/** Session sheet: edits a local copy. "Add it" writes the draft (one session appended); Close discards. */
export function SheetSession({ draft, commit, close }: SheetProps) {
  const [s, setS] = useState<SessForm>(() => ({ ...emptyForm('class'), title: '' }));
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
    commit((d) => ({ ...d, sessions: [...d.sessions.filter((x) => !untouched(x)), row] }));
    close();
  };
  void draft;
  return (
    <>
      <header className="nns-head"><b>Add a class or party</b><button type="button" className="nns-link" onClick={close} data-testid="nns-close">Close</button></header>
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
      <button type="button" className="nns-main" onClick={done} data-testid="nns-done">Add it</button>
    </>
  );
}
