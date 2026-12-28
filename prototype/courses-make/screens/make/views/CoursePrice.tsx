import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { PAYMENT_LABEL, PAYMENT_METHODS, togglePayment } from '@/modules/organiser/events/paymentModel';
import { WORDS, classDates, classesWord, dayWords, linkBad, priceBad, type CourseMake, type Late, type Missing, type Step } from '../courseMake';
import { Choice, CourseStep, Problem, type StepProps } from './parts';

type Value = Pick<CourseMake, 'price' | 'onePrice' | 'late' | 'upTo' | 'pay' | 'link'>;

/** Course screen 4: price (can be skipped), how to pay, booking link, then Publish or Save as draft. */
export function CoursePrice({ course: c, onChange, tried, missing, onFix, ...step }: StepProps & {
  course: CourseMake; onChange: (p: Partial<Value>) => void; tried: boolean;
  /** What stops Publish, shown once it was tapped. */
  missing: Missing[]; onFix: (s: Step) => void;
}) {
  const dates = classDates(c);
  const priced = c.price.trim() !== '';
  const money = (key: 'price' | 'onePrice', label: string, note: string) => {
    const bad = tried && priceBad(c[key]);
    return (
      <div className={bad ? 'cm-bad' : undefined}>
        <Field label={label} htmlFor={`cm-${key}`}>
          <div className="cm-money">
            <span aria-hidden="true">&pound;</span>
            <input id={`cm-${key}`} className="p3-in" inputMode="decimal" autoComplete="off" value={c[key]} aria-invalid={bad} onChange={(e) => onChange({ [key]: e.target.value })} />
          </div>
        </Field>
        {bad ? <Problem>{WORDS.price}</Problem> : <p className="p3-note">{note}</p>}
      </div>
    );
  };
  const late = (k: Late, label: string) => <Choice on={c.late === k} label={label} onClick={() => onChange({ late: k })} />;
  const badLink = tried && linkBad(c.link);
  return (
    <CourseStep {...step} step={5} title="Price" next="Publish" later="Save as draft" busyWord={'Publishing\u2026'} failed={WORDS.notLive}>
      {tried && missing.length > 0 && (
        <div className="nnt-block wk-block cm-need" role="alert">
          <b>Before it can go live</b>
          {missing.map((m) => <button type="button" key={m.words} onClick={() => onFix(m.step)}><span>{m.words}</span><span aria-hidden="true">&rsaquo;</span></button>)}
        </div>
      )}
      {money('price', 'Whole course', c.price ? `One price for all ${classesWord(dates.length)}.` : 'You can skip this and add a price later.')}
      {priced && (
        <>
          {money('onePrice', 'One class', 'Only if people can pay for a single class. Leave empty if not.')}
          <div>
            <p className="wk-head">Can people join after the first class?</p>
            <div className="cm-list" style={{ marginTop: 0 }}>
              {late('any', 'Yes, any time')}
              {dates.length > 2 && late('upto', 'Yes, for the first few classes')}
              {c.late === 'upto' && dates.length > 2 && (
                <Field label="Last class they can join at" htmlFor="cm-upto">
                  <select id="cm-upto" className="p3-in" value={c.upTo} onChange={(e) => onChange({ upTo: Number(e.target.value) })}>
                    {dates.slice(1, -1).map((d, i) => <option key={d} value={i + 2}>{`Class ${i + 2} \u00b7 ${dayWords(d)}`}</option>)}
                  </select>
                </Field>
              )}
              {late('no', 'No, from the first class only')}
            </div>
            {c.late !== 'no' && <p className="p3-note">Late joiners pay the full course price.</p>}
          </div>
        </>
      )}
      <div>
        <p className="wk-head">How do dancers pay?</p>
        <div className="p3-chips cm-chips">
          {PAYMENT_METHODS.map((m) => <button type="button" key={m} aria-pressed={c.pay.includes(m)} onClick={() => onChange({ pay: togglePayment(c.pay, m) })}>{PAYMENT_LABEL[m]}</button>)}
        </div>
      </div>
      <div className={badLink ? 'cm-bad' : undefined}>
        <Field label="Booking link, if you have one" htmlFor="cm-link">
          <input id="cm-link" className="p3-in" type="url" inputMode="url" autoComplete="off" placeholder="https://" value={c.link} aria-invalid={badLink} onChange={(e) => onChange({ link: e.target.value })} />
        </Field>
        {badLink ? <Problem>{WORDS.link}</Problem> : !c.link && <p className="p3-note">{'With no link, your page says \u201cBook with the organiser first.\u201d'}</p>}
      </div>
    </CourseStep>
  );
}
