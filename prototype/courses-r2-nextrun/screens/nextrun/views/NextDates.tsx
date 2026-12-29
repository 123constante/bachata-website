// Copy of CourseDates for the next run: it starts after the last class of the run on now.
import { useState } from 'react';
import { addDaysToKey } from '@/lib/londonDate';
import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { COUNT_MAX, COUNT_MIN, SKIP_MAX, WORDS, addingBad, classId, classRows, classesWord, clock, dateBad, dayWords, endsFar, isOver, lastDay, monthlyWords, patternWords, pickedPassed, skipsUsed, switchPattern, timesBad, unusedSkips, type CourseMake, type Now, type Pattern } from '@/modules/organiser/p3/new/course/courseMake';
import { Picks, Problem } from '@/modules/organiser/p3/new/course/views/parts';
import { NextStep, type NextProps } from './NextStep';

type Value = Pick<CourseMake, 'pattern' | 'first' | 'count' | 'start' | 'end' | 'skipped' | 'picked' | 'adding'>;

const EVERY: readonly { key: Pattern; label: string }[] = [
  { key: 'week', label: 'Every week' }, { key: 'fortnight', label: 'Every 2 weeks' }, { key: 'month', label: 'Every month' }, { key: 'picked', label: 'Dates I pick' },
];

/** Course screen 2: how often, first class, how many, and every class date. */
export function NextDates({ course, now, after, tried, check = false, onChange, ...step }: NextProps & {
  course: CourseMake; now: Now; onChange: (p: Partial<Value>) => void;
  /** Next was tapped with something wrong. */
  tried: boolean;
  /** The flyer was not clear about the times. */
  check?: boolean;
  /** The last class of the run on now: the next run starts after it. */
  after: string | null;
}) {
  const c = course;
  /** The list started from the dates of the pattern before. */
  const [came, setCame] = useState(false);
  const picks = c.pattern === 'picked';
  const rows = classRows(c);
  const dates = rows.filter((r) => r.n !== null).map((r) => r.date);
  const last = dates[dates.length - 1];
  const tooSoon = (d: string) => (after && d && d <= after ? `This run\u2019s last class is ${dayWords(after)}. Pick a later date.` : null);
  const addProblem = addingBad(c, now) ?? tooSoon(c.adding);
  const noFit = unusedSkips(c);
  const { today } = now;
  const firstBad = picks || !c.first ? null : tooSoon(c.first) ?? dateBad(c.first, c.start, now) ?? (endsFar(c, now) ? WORDS.endsFar : null);
  const skipFull = skipsUsed(c) >= SKIP_MAX;
  const pick = (pattern: Pattern) => {
    if (pattern === c.pattern) return;
    setCame(pattern === 'picked' && !c.picked.length && dates.length > 0);
    onChange(switchPattern(c, pattern));
  };
  const wrongTimes = timesBad(c);
  /** Dates I pick, Next tapped with too few on the list. */
  const few = tried && picks && dates.length < COUNT_MIN;
  const oldPick = pickedPassed(c, now);
  return (
    <NextStep {...step} step={1} title="Dates">
      {after && after >= now.today && <p className="p3-note">{`The run on now ends ${dayWords(after)}. The next one starts after that.`}</p>}
      <div>
        <p className="wk-head">How often?</p>
        <Picks id="cm-pattern" label="How often?" items={EVERY} on={c.pattern ? [c.pattern] : []} onPick={pick} />
        {tried && !c.pattern && <Problem>Pick how often.</Problem>}
      </div>

      {c.pattern && !picks && (
        <>
          <div className={firstBad || (tried && !c.first) ? 'cm-bad' : undefined}>
            <Field label="First class" htmlFor="cm-first">
              <input id="cm-first" type="date" className="p3-in" min={after ? addDaysToKey(after, 1) : today} max={lastDay(today)} value={c.first} onChange={(e) => onChange({ first: e.target.value })} />
            </Field>
            {firstBad ? <Problem>{firstBad}</Problem>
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
        <div className={wrongTimes || (tried && (!c.start || !c.end)) ? 'cm-bad' : undefined}>
        {check && <span className="p3-tag p3-new-check cm-check">Check this</span>}
        <div className="cm-two">
          <Field label="Starts" htmlFor="cm-start"><input id="cm-start" type="time" className="p3-in" value={c.start} onChange={(e) => onChange({ start: e.target.value })} /></Field>
          <Field label="Ends" htmlFor="cm-end"><input id="cm-end" type="time" className="p3-in" value={c.end} onChange={(e) => onChange({ end: e.target.value })} /></Field>
        </div>
        {wrongTimes ? <Problem>{WORDS.badTimes}</Problem> : tried && (!c.start || !c.end) && <Problem>{WORDS.noTimes}</Problem>}
        </div>
      )}

      {picks && (
        <div className={addProblem || (few && !c.adding) ? 'cm-bad' : undefined}>
          <Field label={c.picked.length ? 'Add another class' : 'Add the first class'} htmlFor="cm-add">
            <input id="cm-add" type="date" className="p3-in" min={after ? addDaysToKey(after, 1) : today} max={lastDay(today)} value={c.adding} onChange={(e) => onChange({ adding: e.target.value })} />
          </Field>
          {addProblem ? <Problem>{addProblem}</Problem>
            : c.adding ? <p className="p3-note">{`Next adds ${dayWords(c.adding)} too.`}</p>
              : few ? <Problem>{WORDS.count}</Problem>
              : came ? <p className="p3-note">These are the dates you had. Add or remove any.</p>
                : !c.picked.length && <p className="p3-note">Twice a week? Pick Every week first, then come back here and add the other days.</p>}
          <button type="button" className="nb-add" style={{ marginTop: 8 }} disabled={!c.adding || !!addProblem} onClick={() => onChange({ picked: [...c.picked, c.adding].sort(), adding: '' })}>+ Add this date</button>
        </div>
      )}

      {rows.length > 0 && !firstBad && (
        <div>
          <div className="nnt-block wk-block" role="status">
            <b>{dates.length > 1 ? `${classesWord(dates.length)} \u00b7 ends ${dayWords(last)}` : classesWord(dates.length)}</b>
            <small>{[patternWords(c), c.start && c.end ? `${clock(c.start)} to ${clock(c.end)}` : null].filter(Boolean).join(', ')}</small>
          </div>
          {oldPick && <Problem>{`${dayWords(oldPick)} has ${oldPick < today ? 'passed' : 'already started'}. Remove it.`}</Problem>}
          {skipFull && <p className="p3-note" role="status">{WORDS.skipMax}</p>}
          {noFit.length > 0 && <p className="p3-note cm-moved" role="status">{`You skipped ${noFit.map(dayWords).join(', ')}. That is not a class day now, so skip the right week below.`}</p>}
          <ul className="cm-dates" aria-label="Every class">
            {rows.map((r) => (
              <li key={r.date} id={classId(r.date)} className={r.n === null ? 'cm-off' : isOver(r.date, c.start, now) ? 'cm-passed' : undefined}>
                <b>{dayWords(r.date)}</b>
                <span>{r.n === null ? 'No class' : r.date < today ? 'Passed' : isOver(r.date, c.start, now) ? 'Started' : `Class ${r.n}`}</span>
                {picks
                  ? <button type="button" aria-label={`Remove ${dayWords(r.date)}`} onClick={() => onChange({ picked: c.picked.filter((d) => d !== r.date) })}>Remove</button>
                  : r.n === null
                    ? <button type="button" aria-label={`Put back ${dayWords(r.date)}`} onClick={() => onChange({ skipped: c.skipped.filter((d) => d !== r.date) })}>Put back</button>
                    : r.n > 1
                      ? <button type="button" disabled={skipFull} aria-label={`Skip ${dayWords(r.date)}`} onClick={() => onChange({ skipped: [...c.skipped, r.date] })}>Skip</button>
                      : <button type="button" disabled aria-hidden="true" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </NextStep>
  );
}
