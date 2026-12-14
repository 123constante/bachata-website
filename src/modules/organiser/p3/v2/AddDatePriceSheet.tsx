import { useEffect, useState, type ReactNode } from 'react';
import { parsePence, penceField } from '../../shared/addDate';
import { V2 } from './copy';

interface PriceField { id: string; label: string; usual: number | null; value: number | null }
export interface PriceSheetResult { door: number | null; online: Record<string, number | null> }

/** One text per field: what the person sees. Equal to the usual price (or empty with no usual) = untouched. */
const startText = (f: PriceField) => (f.value != null ? penceField(f.value) : f.usual != null ? penceField(f.usual) : '');

/**
 * Add a date: the price of this one date, held on the form until Add. Door price, then one field per paid online
 * ticket (none when the person cannot take money). Done checks every field and tells the person beside the field.
 */
export function AddDatePriceSheet({ dateLine, door, online, doorLocked, changed, onDone, onBack, onClose }: {
  dateLine: string; door: PriceField; online: PriceField[]; doorLocked?: string | null; changed: boolean;
  onDone: (r: PriceSheetResult) => void; onBack: () => void; onClose: () => void;
}) {
  const fields = [door, ...online];
  // The page behind must not scroll while the sheet is open.
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, []);
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.id, startText(f)])));
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (id: string, v: string) => { setText((t) => ({ ...t, [id]: v })); setErrs((e) => { const n = { ...e }; delete n[id]; return n; }); };
  const done = () => {
    const out: Record<string, number | null> = {};
    const bad: Record<string, string> = {};
    for (const f of fields) {
      if (f.id === door.id && doorLocked) { out[f.id] = f.value; continue; }
      const t = (text[f.id] ?? '').trim();
      if (t === '' && f.usual == null && f.value == null) { out[f.id] = null; continue; }
      const r = parsePence(t);
      if (r.ok === false) { bad[f.id] = r.line; continue; }
      out[f.id] = r.pence === f.usual ? null : r.pence;
    }
    if (Object.keys(bad).length) { setErrs(bad); return; }
    onDone({ door: out[door.id] ?? null, online: Object.fromEntries(online.map((f) => [f.id, out[f.id] ?? null])) });
  };
  const field = (f: PriceField, label: ReactNode, locked?: string | null) => (
    <div key={f.id}>
      <label className="adp-lab" htmlFor={`adp-${f.id}`}>{label}</label>
      <input id={`adp-${f.id}`} className="adp-in" type="text" inputMode="decimal" data-testid={`adp-${f.id}`} readOnly={!!locked} aria-readonly={!!locked}
        aria-invalid={!!errs[f.id]} value={text[f.id] ?? ''} onChange={(e) => set(f.id, e.target.value)} />
      {locked ? <p className="adp-note" data-testid={`adp-lock-${f.id}`}>{locked}</p> : null}
      {errs[f.id] ? <p className="adp-err" role="alert" data-testid={`adp-err-${f.id}`}>{errs[f.id]}</p> : null}
    </div>
  );
  return (
    <div className="adp-scrim" data-testid="adp-scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="adp" role="dialog" aria-modal="true" aria-label="Price" data-testid="adp-sheet">
        <div className="adp-head"><b className="adp-title">Price</b><button type="button" className="adp-close" data-testid="adp-close" onClick={onClose}>Close</button></div>
        {field(door, <>Price at the door (&pound;)</>, doorLocked)}
        {online.map((f) => field(f, online.length > 1 ? V2.priceSheet.ticketField(f.label) : <>Online ticket (&pound;)</>))}
        <p className="adp-only" data-testid="adp-only">For {dateLine} only.</p>
        <button type="button" className="adp-done" data-testid="adp-done" onClick={done}>Done</button>
        {changed ? <button type="button" className="adp-done adp-usual" data-testid="adp-back" onClick={onBack}>Back to the usual price</button> : null}
      </div>
    </div>
  );
}
