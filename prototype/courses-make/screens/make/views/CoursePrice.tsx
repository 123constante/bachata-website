import { useEffect, useState } from 'react';
import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { PAYMENT_LABEL, PAYMENT_METHODS } from '@/modules/organiser/events/paymentModel';
import { togglePay } from '@/modules/organiser/p3/new/model';
import { WORDS, asksLate, classDates, classesWord, clock, dayWords, isFree, isZero, linkBad, priceBad, readCoursePrice, ticketLinkMissing, type CourseMake, type Late, type Missing, type Rule } from '../courseMake';
import { CourseStep, Picks, Problem, type StepProps } from './parts';

type Value = Pick<CourseMake, 'price' | 'onePrice' | 'late' | 'upTo' | 'pay' | 'link' | 'rule' | 'raffle'>;

const RULES: readonly { key: Rule; label: string }[] = [{ key: 'sign_up_first', label: 'Yes, book first' }, { key: 'drop_in', label: 'No, just turn up' }];

/** Course screen 4: how to pay, price (can be skipped), booking rule, joining late and link, the raffle, then a look at the page or Save as draft. */
export function CoursePrice({ course: c, onChange, tried, missing, onFix, owner, contact, ...step }: StepProps & {
  course: CourseMake; onChange: (p: Partial<Value>) => void; tried: boolean;
  /** What stops it going live, shown once Next was tapped. */
  missing: Missing[]; onFix: (m: Missing) => void;
  /** Only the page owner can switch the raffle. */
  owner: boolean;
  /** The organiser page shows a way to message them. */
  contact: boolean;
}) {
  const dates = classDates(c);
  const free = isFree(c);
  const priced = !free && c.price.trim() !== '';
  /** The boxes left so far: a price that cannot be used is said then, not only at the tap. */
  const [left, setLeft] = useState<string[]>([]);
  // Kept on the phone half typed: read before anything shows it.
  useEffect(() => { for (const key of ['price', 'onePrice'] as const) { const t = readCoursePrice(c[key]); if (t !== c[key]) onChange({ [key]: t }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, as it opens
  const money = (key: 'price' | 'onePrice', label: string, note: string) => {
    const bad = (tried || left.includes(key)) && priceBad(c[key]);
    return (
      <div className={bad ? 'cm-bad' : undefined}>
        <Field label={label} htmlFor={`cm-${key}`}>
          <div className="cm-money">
            <span aria-hidden="true">&pound;</span>
            <input id={`cm-${key}`} className="p3-in" inputMode="decimal" autoComplete="off" value={c[key]} aria-invalid={bad} onChange={(e) => onChange({ [key]: e.target.value })} onBlur={() => { const t = readCoursePrice(c[key]); if (t !== c[key]) onChange({ [key]: t }); setLeft((l) => [...l, key]); }} />
          </div>
        </Field>
        {bad ? <Problem>{!isZero(c[key]) ? WORDS.price : key === 'price' ? WORDS.priceZero : WORDS.onePriceZero}</Problem> : <p className="p3-note">{note}</p>}
      </div>
    );
  };
  const lates: { key: Late; label: string }[] = [{ key: 'any', label: 'Yes, any time' }, ...(dates.length > 2 ? [{ key: 'upto' as const, label: 'Yes, for the first few classes' }] : []), { key: 'no', label: 'No, from the first class only' }];
  const noTicketLink = tried && ticketLinkMissing(c);
  const badLink = noTicketLink || (tried && linkBad(c.link));
  return (
    <CourseStep {...step} step={5} title="Price" next="See the page" later="Save as draft">
      {tried && missing.length > 0 && (
        <div className="nnt-block wk-block cm-need" role="alert">
          <b>Before it can go live</b>
          {missing.map((m) => <button type="button" key={m.words} onClick={() => onFix(m)}><span>{m.words}</span><span aria-hidden="true">&rsaquo;</span></button>)}
        </div>
      )}
      <div>
        <p className="wk-head">How do dancers pay?</p>
        <Picks id="cm-pay" label="How do dancers pay?" items={PAYMENT_METHODS.map((key) => ({ key, label: PAYMENT_LABEL[key] }))} on={c.pay} onPick={(m) => { const pay = togglePay(c.pay, m); onChange(pay.includes('free') ? { pay, raffle: false } : { pay }); }} />
        <p className="p3-note">{free ? (c.price.trim() ? 'Shows as Free. The price you typed comes back if you take Free off.' : 'Shows as Free on the course.') : 'Pick every way that works. Free stands on its own.'}</p>
      </div>
      {!free && money('price', 'Whole course', c.price ? `One price for all ${classesWord(dates.length)}.` : 'You can skip this and add a price later.')}
      {priced && money('onePrice', 'One class', 'Only if people can pay for a single class. Leave empty if not.')}
      <div>
        <p className="wk-head">Do dancers need to book first?</p>
        <Picks id="cm-rule" label="Do dancers need to book first?" items={RULES} on={c.rule ? [c.rule] : []} onPick={(rule) => onChange({ rule })} />
        <p className="p3-note">{!c.rule ? 'Pick one. It is needed to go live.' : c.rule === 'sign_up_first' ? 'They book with you before they come.' : 'They can come to any class without booking.'}</p>
      </div>
      {/* Joining late has nothing to do with the price: asked with or without one. */}
      {!free && asksLate(c) && (
        <div>
          <p className="wk-head">Can people join after the first class?</p>
          <Picks wide label="Can people join after the first class?" items={lates} on={[c.late]} onPick={(late) => onChange({ late })} />
          {c.late === 'upto' && dates.length > 2 && (
            <Field label="Last class they can join at" htmlFor="cm-upto">
              <select id="cm-upto" className="p3-in" value={c.upTo} onChange={(e) => onChange({ upTo: Number(e.target.value) })}>
                {dates.slice(1, -1).map((d, i) => <option key={d} value={i + 2}>{`Class ${i + 2} \u00b7 ${dayWords(d)}`}</option>)}
              </select>
            </Field>
          )}
          {priced && c.late !== 'no' && <p className="p3-note">Late joiners pay the full course price.</p>}
        </div>
      )}
      <div className={badLink ? 'cm-bad' : undefined}>
        <Field label={c.pay.includes('ticket_link') ? 'Ticket link' : 'Booking link, if you have one'} htmlFor="cm-link">
          <input id="cm-link" className="p3-in" type="url" inputMode="url" autoComplete="off" placeholder="https://" value={c.link} aria-invalid={badLink} onChange={(e) => onChange({ link: e.target.value })} />
        </Field>
        {badLink ? <Problem>{noTicketLink ? WORDS.ticketLink : WORDS.link}</Problem> : !c.link && c.rule === 'sign_up_first' && <p className="p3-note">{contact ? 'With no link, dancers are sent to your profile to message you.' : 'With no link, your page says \u201cBook with the organiser first.\u201d'}</p>}
      </div>
      {/* The app's own switch, course words. A free course has nothing to win, and only the page owner may switch it. */}
      {!free && (owner ? (
        <div>
          <button type="button" className="nb-chip wk-wide" role="switch" aria-checked={c.raffle} aria-pressed={c.raffle} aria-label="Raffle" onClick={() => onChange({ raffle: !c.raffle })} data-testid="p3-new-raffle-switch">
            <span data-testid="p3-new-raffle-label">{c.raffle ? 'Raffle: On' : 'Raffle: Off'}</span>
          </button>
          <p className="p3-note">A raffle winner can come to class 1 free. It brings new dancers to try your course.</p>
          {c.raffle && <p className="p3-note">{`A winner can pick class 1 only, until it starts${dates[0] && c.start ? ` (${dayWords(dates[0])}, ${clock(c.start)})` : ''}. One free class per course.`}</p>}
        </div>
      ) : <p className="p3-note">Only the page owner can turn the raffle on.</p>)}
    </CourseStep>
  );
}
