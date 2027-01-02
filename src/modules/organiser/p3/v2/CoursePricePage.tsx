import { useState, type ReactNode } from 'react';
import { readCoursePrice } from '@/modules/organiser/p3/new/course/courseMake';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { BOOK_FIRST, courseBooking, pounds, type CourseBookingInput } from '@/modules/event-page/bento/blocks/courseBooking';
import { CourseBookingFacts } from '@/modules/event-page/bento/blocks/CourseBookingFacts';
import '@/modules/organiser/p3/v2/coursePrice.css';

type LateRule = CourseBookingInput['late'];

/** What the organiser types. Prices stay as typed text until Save, so nothing typed is ever lost. */
export interface CoursePriceValues { course: string; oneClass: string; late: LateRule; upTo: number; dropIn?: boolean }

interface CoursePricePageProps {
  /** The draft to start from (what was typed last time, saved or not). */
  value: CoursePriceValues;
  /** What is saved now; a draft that differs shows "Not saved yet". */
  saved: CoursePriceValues;
  /** Classes of the run on screen, in order: "Tue 19 Jan". */
  classDates: string[];
  /** Number of the next class; null when none is left. */
  nextClass: number | null;
  link: string | null;
  /** "Just turn up" course: the joining-late question is not asked. */
  dropIn?: boolean;
  /** Someone who may not change it sees the page without the booking question. */
  canSetBooking?: boolean;
  /** People already booked on this course. */
  bookedCount?: number;
  /** The price list was shaped by the team: shown, not typed over. */
  locked?: boolean;
  onDraft: (v: CoursePriceValues) => void;
  onSave: (v: CoursePriceValues) => Promise<{ ok: boolean; error: string | null }>;
  onLink: () => void;
  onClose: () => void;
}

const PRICE = /^\d{1,3}(\.\d{1,2})?$/;
const BAD_PRICE = 'Type a price from 0 to 999, like 64 or 9.50. Type 0 if it is free.';
export const priceOf = (t: string): number | null => (t.trim() === '' || bad(t) ? null : Number(readCoursePrice(t)));
const bad = (t: string) => t.trim() !== '' && !PRICE.test(readCoursePrice(t).trim());

/** The two lines of the Price box on the edit screen, for a course. */
export function priceBoxWords(v: CoursePriceValues, link: string | null): { m: string; s: string } {
  const parts = [priceOf(v.course) != null ? `${pounds(priceOf(v.course)!)} course` : null, priceOf(v.oneClass) != null ? `${pounds(priceOf(v.oneClass)!)} one class` : null].filter(Boolean);
  return { m: parts.length ? parts.join(' \u00b7 ') : 'Add the price', s: link ? 'Booked on your link' : 'Booked with you' };
}

const same = (a: CoursePriceValues, b: CoursePriceValues) => a.course.trim() === b.course.trim() && a.oneClass.trim() === b.oneClass.trim() && a.late === b.late && (a.late !== 'upto' || a.upTo === b.upTo) && a.dropIn === b.dropIn;

export function CoursePricePage({ value, saved, classDates, nextClass, link, dropIn: savedDropIn = false, bookedCount = 0, canSetBooking = true, locked = false, onDraft, onSave, onLink, onClose }: CoursePricePageProps) {
  const [v, setV] = useState(value);
  const [tried, setTried] = useState(false);
  /** The boxes left so far: a price that cannot be used is said then, not only at the tap. */
  const [left, setLeft] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<CoursePriceValues>) => { const next = { ...v, ...patch }; setV(next); onDraft(next); setProblem(null); };
  const count = classDates.length;
  const dropIn = v.dropIn ?? savedDropIn;
  // Class 1 is "no" and the last class is "any time", so the choice runs between them.
  const middle = Array.from({ length: Math.max(count - 2, 0) }, (_, i) => i + 2);
  const input: CourseBookingInput = {
    coursePrice: priceOf(v.course), oneClassPrice: priceOf(v.oneClass), late: v.late, upTo: v.upTo,
    upToDate: classDates[v.upTo - 1] ?? null, classCount: count, nextClass, hasLink: !!link, dropIn,
  };
  const view = courseBooking(input);
  const dirty = !same(v, saved);
  const save = async () => {
    setTried(true);
    if (bad(v.course) || bad(v.oneClass)) return;
    setBusy(true);
    const r = await onSave({ ...v, course: readCoursePrice(v.course), oneClass: readCoursePrice(v.oneClass) });
    setBusy(false);
    if (r.ok) onClose(); else setProblem(r.error || 'Not saved. Check your connection and try again. What you typed is still here.');
  };
  const money = (id: string, key: 'course' | 'oneClass', label: string, hint: string) => {
    const wrong = (tried || left.includes(key)) && bad(v[key]);
    return (
      <div className="cb-field">
        <label className="flab" htmlFor={id}>{label}</label>
        <div className={wrong ? 'cb-money cb-wrong' : 'cb-money'}>
          <span aria-hidden="true">&pound;</span>
          <input id={id} className="fld" inputMode="decimal" autoComplete="off" aria-invalid={wrong} aria-describedby={`${id}-hint`} disabled={busy} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} onBlur={() => { const t = readCoursePrice(v[key]); if (t !== v[key]) set({ [key]: t }); setLeft((l) => [...l, key]); }} />
        </div>
        <p id={`${id}-hint`} className={wrong ? 'err' : 'hint'} role={wrong ? 'alert' : undefined}>{wrong ? BAD_PRICE : hint}</p>
      </div>
    );
  };
  const choice = (k: LateRule, words: string) => (
    <label className="radio" key={k}>
      <input type="radio" name="cb-late" disabled={busy} checked={v.late === k} onChange={() => set({ late: k, upTo: k === 'upto' ? Math.min(Math.max(v.upTo, 2), Math.max(count - 1, 2)) : v.upTo })} />
      <span>{words}</span>
    </label>
  );
  return (
    <V2Sheet page className="cb-page" open title="Price and joining" onClose={onClose}>
      <section className="cb-sec">
        <h3 className="cb-h">Price</h3>
        {locked ? (
          <>
            {view.prices.length > 0 && <CoursePreview><CourseBookingFacts booking={{ prices: view.prices, join: null }} /></CoursePreview>}
            <p className="hint">The Bachata Calendar team set these prices. Message us to change them.</p>
          </>
        ) : (
          <>
            {money('cb-course', 'course', 'Whole course', count > 0 ? `One price for all ${count} classes.` : 'One price for all the classes.')}
            {money('cb-one', 'oneClass', 'One class', 'Only if people can pay for a single class. Leave empty if not.')}
          </>
        )}
      </section>

      {canSetBooking && (
      <section className="cb-sec">
        <h3 className="cb-h">Booking</h3>
        <p className="flab" id="cb-first-q">Do dancers need to book first?</p>
        <div role="radiogroup" aria-labelledby="cb-first-q" className="cb-radios">
          {([[false, 'Yes, book first'], [true, 'No, just turn up']] as const).map(([value, words]) => (
            <label key={words} className="radio">
              <input type="radio" name="cb-first" checked={dropIn === value} disabled={busy} onChange={() => set({ dropIn: value })} />
              <span>{words}</span>
            </label>
          ))}
        </div>
        <p className="hint">{dropIn ? 'They can come to any class without booking.' : 'They book with you before they come.'}</p>
        {bookedCount > 0 && dropIn !== savedDropIn && <p className="hint">{bookedCount === 1 ? '1 person has' : `${bookedCount} people have`} already booked. They keep their place.</p>}
      </section>
      )}

      <section className="cb-sec">
        <h3 className="cb-h">Joining late</h3>
        {dropIn ? (
          <p className="hint">This course is drop-in, so people can come to any class.</p>
        ) : (
          <>
            <p className="flab" id="cb-late-q">Can people join after the first class?</p>
            <div role="radiogroup" aria-labelledby="cb-late-q" className="cb-radios">
              {choice('no', 'No, from the first class only')}
              {middle.length > 0 && choice('upto', 'Yes, for the first few classes')}
              {v.late === 'upto' && middle.length > 0 && (
                <div className="cb-upto">
                  <label className="flab" htmlFor="cb-upto">Last class they can join at</label>
                  <select id="cb-upto" className="fld" disabled={busy} value={v.upTo} onChange={(e) => set({ upTo: Number(e.target.value) })}>
                    {middle.map((n) => <option key={n} value={n}>Class {n}{classDates[n - 1] ? ` \u00b7 ${classDates[n - 1]}` : ''}</option>)}
                  </select>
                </div>
              )}
              {choice('any', 'Yes, at any class')}
            </div>
            <p className="hint">{v.late === 'unset' ? 'Not chosen yet. Once the course starts, your page says \u201cAsk the organiser if you can still join.\u201d' : 'Late joiners pay the full course price.'}</p>
          </>
        )}
      </section>

      <section className="cb-sec">
        <h3 className="cb-h">Where people book</h3>
        {link
          ? <p className="cb-link" data-testid="cb-link">{link.replace(/^https?:\/\//, '')}</p>
          : <p className="hint">No booking link yet. Your page says &ldquo;{BOOK_FIRST}&rdquo;</p>}
        <button type="button" className="btn sec" disabled={busy} onClick={onLink}>{link ? 'Change the link' : 'Add a booking link'}</button>
      </section>

      <section className="cb-sec">
        <h3 className="cb-h">What dancers see</h3>
        <CoursePreview bar={view.bar}>
          {view.prices.length === 0 && !view.join
            ? <p className="cb-none">No price on your page yet.</p>
            : <CourseBookingFacts booking={view} />}
        </CoursePreview>
      </section>

      <div className="cb-bar">
        {problem ? <p className="err" role="alert" data-testid="cb-problem">{problem}</p> : dirty ? <p className="hint" data-testid="cb-dirty">Not saved yet.</p> : null}
        <button type="button" className="btn pri" data-testid="cb-save" disabled={busy} aria-busy={busy} onClick={() => { void save(); }}>{busy ? 'Saving\u2026' : 'Save'}</button>
      </div>
    </V2Sheet>
  );
}

/** A small copy of the course card and bottom bar, in the public page's colours. */
function CoursePreview({ children, bar }: { children: ReactNode; bar?: ReturnType<typeof courseBooking>['bar'] }) {
  return (
    <div className="cb-preview" data-testid="cb-preview">
      <div className="cb-preview-card">{children}</div>
      {bar?.kind === 'link' && <div className="cb-preview-bar cb-go">{bar.label}</div>}
      {bar?.kind === 'words' && <div className="cb-preview-bar cb-words">{bar.words}</div>}
    </div>
  );
}
