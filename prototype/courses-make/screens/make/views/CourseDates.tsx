import { useState } from 'react';
import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { COUNT_MAX, COUNT_MIN, WORDS, classRows, classesWord, clock, dayWords, monthlyWords, patternWords, type CourseMake, type Pattern } from '../courseMake';
import { Choice, CourseStep, Problem, type StepProps } from './parts';

type Value = Pick<CourseMake, 'pattern' | 'first' | 'count' | 'start' | 'end' | 'skipped' | 'picked'>;

/** Course screen 2: how often, first class, how many, and every class date. */
export function CourseDates({ course, today, tried, typedDate = '', onChange, ...step }: StepProps & {
  course: CourseMake; today: string; onChange: (p: Partial<Value>) => void;
  /** Next was tapped with something wrong. */
  tried: boolean;
  /** A date typed but not added yet. */
  typedDate?: string;
}) {
  const c = course;
  const [adding, setAdding] = useState(typedDate);
  const picks = c.pattern === 'picked';
  const rows = classRows(c);
  const dates = rows.filter((r) => r.n !== null).map((r) => r.date);
  const last = dates[dates.length - 1];
  const addProblem = !adding ? null : adding < today ? WORDS.passed : c.picked.includes(adding) ? WORDS.twice : c.picked.length >= COUNT_MAX ? WORDS.count : null;
  const passed = !picks && !!c.first && c.first < today;
  const every = (pattern: Pattern, label: string) => (
    <Choice on={c.pattern === pattern} label={label} onClick={() => onChange({ pattern })} />
  );
  return (
    <CourseStep {...step} step={3} title="Dates">
      <div>
        <p className="wk-head">How often?</p>
        <div className="cm-two">
          {every('week', 'Every week')}
          {every('fortnight', 'Every 2 weeks')}
          {every('month', 'Every month')}
          {every('picked', 'Dates I pick')}
        </div>
        {tried && !c.pattern && <Problem>Pick how often.</Problem>}
      </div>

      {c.pattern && !picks && (
        <>
          <div className={passed || (tried && !c.first) ? 'cm-bad' : undefined}>
            <Field label="First class" htmlFor="cm-first">
              <input id="cm-first" type="date" className="p3-in" min={today} value={c.first} onChange={(e) => onChange({ first: e.target.value, skipped: [] })} />
            </Field>
            {passed ? <Problem>{WORDS.passed}</Problem>
              : tried && !c.first ? <Problem>Pick the first date.</Problem>
                : c.pattern === 'month' && c.first && <p className="p3-note">{`The ${monthlyWords(c.first)}`}</p>}
          </div>
          <div>
            <p className="wk-head">How many classes?</p>
            <div className="cm-count">
              <button type="button" aria-label="One class fewer" disabled={c.count <= COUNT_MIN} onClick={() => onChange({ count: c.count - 1 })}>&minus;</button>
              <output aria-live="polite">{classesWord(c.count)}</output>
              <button type="button" aria-label="One class more" disabled={c.count >= COUNT_MAX} onClick={() => onChange({ count: c.count + 1 })}>+</button>
            </div>
            {(c.count >= COUNT_MAX || c.count <= COUNT_MIN) && <p className="p3-note">{WORDS.count}</p>}
          </div>
        </>
      )}

      {c.pattern && (
        <div className="cm-two">
          <Field label="Starts" htmlFor="cm-start"><input id="cm-start" type="time" className="p3-in" value={c.start} onChange={(e) => onChange({ start: e.target.value })} /></Field>
          <Field label="Ends" htmlFor="cm-end"><input id="cm-end" type="time" className="p3-in" value={c.end} onChange={(e) => onChange({ end: e.target.value })} /></Field>
        </div>
      )}

      {picks && (
        <div className={addProblem ? 'cm-bad' : undefined}>
          <Field label={c.picked.length ? 'Add another class' : 'Add the first class'} htmlFor="cm-add">
            <input id="cm-add" type="date" className="p3-in" min={today} value={adding} onChange={(e) => setAdding(e.target.value)} />
          </Field>
          {addProblem && <Problem>{addProblem}</Problem>}
          <button type="button" className="nb-add" style={{ marginTop: 8 }} disabled={!adding || !!addProblem} onClick={() => { onChange({ picked: [...c.picked, adding].sort() }); setAdding(''); }}>+ Add this date</button>
        </div>
      )}

      {rows.length > 0 && !passed && (
        <div>
          <div className="nnt-block wk-block" role="status">
            <b>{dates.length > 1 ? `${classesWord(dates.length)} \u00b7 ends ${dayWords(last)}` : classesWord(dates.length)}</b>
            <small>{[patternWords(c), c.start && c.end ? `${clock(c.start)} to ${clock(c.end)}` : null].filter(Boolean).join(', ')}</small>
          </div>
          {tried && picks && dates.length < COUNT_MIN && <Problem>{WORDS.count}</Problem>}
          <ul className="cm-dates" aria-label="Every class">
            {rows.map((r) => (
              <li key={r.date} className={r.n === null ? 'cm-off' : undefined}>
                <b>{dayWords(r.date)}</b>
                <span>{r.n === null ? 'No class' : `Class ${r.n}`}</span>
                {picks
                  ? <button type="button" aria-label={`Remove ${dayWords(r.date)}`} onClick={() => onChange({ picked: c.picked.filter((d) => d !== r.date) })}>Remove</button>
                  : r.n === null
                    ? <button type="button" aria-label={`Put back ${dayWords(r.date)}`} onClick={() => onChange({ skipped: c.skipped.filter((d) => d !== r.date) })}>Put back</button>
                    : r.n > 1
                      ? <button type="button" aria-label={`Skip ${dayWords(r.date)}`} onClick={() => onChange({ skipped: [...c.skipped, r.date] })}>Skip</button>
                      : <button type="button" disabled aria-hidden="true" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </CourseStep>
  );
}
