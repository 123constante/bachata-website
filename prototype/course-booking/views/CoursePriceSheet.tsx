import { useState } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';

export type LateRule = 'unset' | 'no' | 'upto' | 'any';
export interface CourseBookingValues { course: string; oneClass: string; late: LateRule; upTo: number }

const CHOICES: [LateRule, string][] = [['no', 'No'], ['upto', 'Up to a class'], ['any', 'Any time']];
const PRICE = /^\d{1,3}(\.\d{1,2})?$/;

export function CoursePriceSheet({ value, classCount, link, onSave, onLink, onClose }: {
  value: CourseBookingValues;
  classCount: number;
  link: string | null;
  onSave: (v: CourseBookingValues) => Promise<{ ok: boolean; error: string | null }>;
  onLink: () => void;
  onClose: () => void;
}) {
  const [v, setV] = useState(value);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<CourseBookingValues>) => { setV((now) => ({ ...now, ...patch })); setProblem(null); };
  const done = async () => {
    const bad = [v.course, v.oneClass].some((p) => p.trim() !== '' && !PRICE.test(p.trim()));
    if (bad) { setProblem('Type a price from 0 to 999, for example 64 or 9.50.'); return; }
    setBusy(true);
    const r = await onSave(v);
    setBusy(false);
    if (r.ok) onClose(); else setProblem(r.error);
  };
  return (
    <V2Sheet open title="Price and joining" closeWord="Close" onClose={onClose}>
      <label className="flab" htmlFor="c-course">Whole course (&pound;)</label>
      <input id="c-course" className="fld" inputMode="decimal" value={v.course} onChange={(e) => set({ course: e.target.value })} />
      <label className="flab" htmlFor="c-one">One class (&pound;), if you sell single classes</label>
      <input id="c-one" className="fld" inputMode="decimal" value={v.oneClass} onChange={(e) => set({ oneClass: e.target.value })} />
      <p className="flab">Can people join after it starts?</p>
      <div className="chipsw">
        {CHOICES.map(([k, words]) => (
          <button type="button" key={k} className={v.late === k ? 'tchip on' : 'tchip'} aria-pressed={v.late === k} onClick={() => set({ late: v.late === k ? 'unset' : k })}>{words}</button>
        ))}
      </div>
      {v.late === 'upto' && (
        <>
          <label className="flab" htmlFor="c-upto">Last class they can join at</label>
          <select id="c-upto" className="fld" value={v.upTo} onChange={(e) => set({ upTo: Number(e.target.value) })}>
            {Array.from({ length: Math.max(classCount, v.upTo) }, (_, i) => <option key={i} value={i + 1}>Class {i + 1}</option>)}
          </select>
        </>
      )}
      <p className="txt">Booking link: {link ?? 'none. Your page says "Book with the organiser first."'}</p>
      <button type="button" className="lnk" onClick={onLink}>{link ? 'Change link' : 'Add a link'}</button>
      {problem ? <p className="err" role="alert">{problem}</p> : null}
      <button type="button" className="btn pri" disabled={busy} aria-busy={busy} onClick={() => { void done(); }}>Done</button>
    </V2Sheet>
  );
}
