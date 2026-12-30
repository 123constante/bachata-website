import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import '@/modules/organiser/p3/new/course/views/courses.css';
import '@/modules/organiser/p3/v2/coursePrice.css';

/** NEW (C): add classes after the last one. Only shows things: every value comes from props. */
export function AddClassesPage({ lastClass, more, max, rows, booked, wholePrice, total, change, newPrice, busy, problem, onMore, onChangePrice, onNewPrice, onSkip, onSave, onClose }: {
  lastClass: string;
  /** How many classes are being added, and the most the course can still take. */
  more: number; max: number;
  rows: { date: string; word: string }[];
  /** null: not known yet, so nothing is said. */
  booked: number | null;
  /** The whole-course price as text, or '' when there is none. */
  wholePrice: string;
  /** Classes in the course after saving. */
  total: number;
  change: boolean; newPrice: string; busy: boolean; problem: string | null;
  onMore: (n: number) => void; onChangePrice: (on: boolean) => void; onNewPrice: (text: string) => void;
  onSkip: (date: string) => void; onSave: () => void; onClose: () => void;
}) {
  const word = more === 1 ? 'class' : 'classes';
  const choice = (on: boolean, label: string) => (
    <label className="radio">
      <input type="radio" name="ac-price-choice" disabled={busy} checked={change === on} onChange={() => onChangePrice(on)} />
      <span>{label}</span>
    </label>
  );
  return (
    <V2Sheet page className="cb-page" open title="Add more classes" onClose={onClose}>
      <section className="cb-sec">
        <p className="hint">{`Your last class is ${lastClass}. New classes go after it.`}</p>
        {max < 1 ? <p className="err" role="status">A course can have up to 16 classes. This one is full.</p> : (
          <>
            <p className="flab">How many more?</p>
            <div className="cm-count">
              <button type="button" aria-label="One class fewer" disabled={busy || more <= 1} onClick={() => onMore(more - 1)}>&minus;</button>
              <output aria-live="polite">{`${more} more ${word}`}</output>
              <button type="button" aria-label="One class more" disabled={busy || more >= max} onClick={() => onMore(more + 1)}>+</button>
            </div>
            {more >= max && <p className="hint">A course can have up to 16 classes.</p>}
            <ul className="cm-dates" aria-label="New classes">
              {rows.map((r) => (
                <li key={r.date}>
                  <b>{r.date}</b><span>{r.word}</span>
                  <button type="button" disabled={busy} aria-label={`Skip ${r.date}`} onClick={() => onSkip(r.date)}>Skip</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {wholePrice && max >= 1 && (
        <section className="cb-sec">
          <h3 className="cb-h">Whole course price</h3>
          <p className="hint">{`Now \u00a3${wholePrice}. The course will have ${total} classes.`}</p>
          <div role="radiogroup" aria-label="Whole course price" className="cb-radios">
            {choice(false, `Keep \u00a3${wholePrice}`)}
            {choice(true, 'Change the price')}
          </div>
          {change && (
            <div>
              <label className="flab" htmlFor="ac-price">New whole course price (&pound;)</label>
              <input id="ac-price" className="fld" inputMode="decimal" value={newPrice} disabled={busy} onChange={(e) => onNewPrice(e.target.value)} />
            </div>
          )}
        </section>
      )}

      {max >= 1 && (
        <div className="cb-bar">
          <p className="hint">{booked === null ? '' : booked > 0 ? `${booked === 1 ? '1 person is' : `${booked} people are`} booked. They stay on the dates they booked, and are not added to the new ones.` : 'Nobody is booked yet.'}</p>
          {problem && <p className="err" role="alert">{problem}</p>}
          <button type="button" className="btn pri" data-testid="ac-save" disabled={busy} aria-busy={busy} onClick={onSave}>{busy ? 'Saving\u2026' : `Add ${more} ${word}`}</button>
        </div>
      )}
    </V2Sheet>
  );
}
