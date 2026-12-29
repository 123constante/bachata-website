// Copy of CoursePrice for the next run: filled in from the run on now, price empty.
import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { WORDS, classDates, classesWord, clock, dayWords, isFree, isZero, priceBad, type CourseMake } from '@/modules/organiser/p3/new/course/courseMake';
import { Problem } from '@/modules/organiser/p3/new/course/views/parts';
import { NextStep, type NextProps } from './NextStep';

type Value = Pick<CourseMake, 'price' | 'onePrice'>;

/** The next run asks for the price only (can be skipped). Everything else carries over (owner 2026-12-29). */
export function NextPrice({ course: c, onChange, tried, oldPrice, ...step }: NextProps & {
  course: CourseMake; onChange: (p: Partial<Value>) => void; tried: boolean;
  /** The price on the page now: it stays there if this is left empty. */
  oldPrice: string;
}) {
  const dates = classDates(c);
  const free = isFree(c);
  const priced = !free && c.price.trim() !== '';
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
        {bad ? <Problem>{!isZero(c[key]) ? WORDS.price : key === 'price' ? WORDS.priceZero : WORDS.onePriceZero}</Problem> : <p className="p3-note">{note}</p>}
      </div>
    );
  };
  const lates: { key: Late; label: string }[] = [{ key: 'any', label: 'Yes, any time' }, ...(dates.length > 2 ? [{ key: 'upto' as const, label: 'Yes, for the first few classes' }] : []), { key: 'no', label: 'No, from the first class only' }];
  const noTicketLink = tried && ticketLinkMissing(c);
  const badLink = noTicketLink || (tried && linkBad(c.link));
  return (
    <NextStep {...step} step={2} title="Price">
      {free && <p className="p3-note">This course is free, so there is no price to type.</p>}
      {!free && money('price', 'Whole course', c.price ? `One price for all ${classesWord(dates.length)}.` : 'Type the price of the next run, or leave it empty.')}
      {!free && !c.price.trim() && oldPrice && <p className="p3-error" role="status">{`If you leave it empty, your page keeps showing \u00a3${oldPrice}, the old price.`}</p>}
      {priced && money('onePrice', 'One class', 'Only if people can pay for a single class. Leave empty if not.')}
      <p className="p3-note">How to pay, booking first, joining late and the link stay as they are now. You can change them on the course itself.</p>
      {!free && c.raffle && <p className="p3-note">{`The new run has its own free class. A winner can pick class 1 only, until it starts${dates[0] && c.start ? ` (${dayWords(dates[0])}, ${clock(c.start)})` : ''}.`}</p>}
    </NextStep>
  );
}
