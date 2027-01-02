// Copy of CoursePrice for the next run: filled in from the run on now, price empty.
import { useEffect, useState } from 'react';
import { Field } from '../../CreateStepsV2.parts';
import { WORDS, classDates, classesWord, clock, dayWords, isFree, isZero, priceBad, readCoursePrice, type CourseMake } from '../courseMake';
import { Problem } from '../views/parts';
import { NextStep, type NextProps } from './NextStep';

type Value = Pick<CourseMake, 'price' | 'onePrice'>;

/** The next run asks for the price only (can be skipped). Everything else carries over (owner 2026-12-29). */
export function NextPrice({ course: c, onChange, tried, oldPrice, onNow, locked, ...step }: NextProps & {
  course: CourseMake; onChange: (p: Partial<Value>) => void; tried: boolean;
  /** The price on the page now: it stays there if this is left empty. */
  oldPrice: string;
  /** Classes are running today: the one price on the page is theirs too. */
  onNow: boolean;
  /** The team set the prices: nothing to type, they carry over. */
  locked: boolean;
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
  return (
    <NextStep {...step} step={2} title="Price">
      {free && <p className="p3-note">This course is free, so there is no price to type.</p>}
      {!free && locked && <p className="p3-note">The Bachata Calendar team set these prices. Message us to change them.</p>}
      {!free && !locked && money('price', 'Whole course', c.price ? `One price for all ${classesWord(dates.length)}.` : 'Type the new price, or leave it empty.')}
      {!free && !locked && !c.price.trim() && oldPrice && <p className="p3-error" role="status">{`If you leave it empty, your page keeps showing \u00a3${oldPrice}, the old price.`}</p>}
      {priced && onNow && <p className="p3-note" role="status">This price also shows for the classes on now.</p>}
      {priced && money('onePrice', 'One class', 'Only if people can pay for a single class. Leave empty if not.')}
      <p className="p3-note">How to pay, booking first, joining late and the link stay as they are now. You can change them on the course itself.</p>
      {!free && c.raffle && <p className="p3-note">{`The new classes have their own free class. A winner can pick class 1 only, until it starts${dates[0] && c.start ? ` (${dayWords(dates[0])}, ${clock(c.start)})` : ''}.`}</p>}
    </NextStep>
  );
}
