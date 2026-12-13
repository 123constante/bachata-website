import { useState } from 'react';
import { parsePence, penceField } from '../../shared/addDate';
import { V2 } from './copy';
import { V2Sheet } from './V2Sheet';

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
  const field = (f: PriceField, label: string, locked?: string | null) => (
    <div key={f.id}>
      <label className="flab" htmlFor={`adp-${f.id}`}>{label}</label>
      <input id={`adp-${f.id}`} className="fld" type="text" inputMode="decimal" data-testid={`adp-${f.id}`} readOnly={!!locked} aria-readonly={!!locked}
        aria-invalid={!!errs[f.id]} value={text[f.id] ?? ''} onChange={(e) => set(f.id, e.target.value)} />
      {locked ? <p className="txt" data-testid={`adp-lock-${f.id}`}>{locked}</p> : null}
      {errs[f.id] ? <p className="err" role="alert" data-testid={`adp-err-${f.id}`}>{errs[f.id]}</p> : null}
    </div>
  );
  return (
    <V2Sheet open title={V2.price} onClose={onClose}>
      <div className="grp" data-testid="adp-sheet">
        {field(door, V2.priceSheet.doorField, doorLocked)}
        {online.map((f) => field(f, online.length > 1 ? V2.priceSheet.ticketField(f.label) : 'Online ticket price (£)'))}
        <p className="txt" data-testid="adp-only">For {dateLine} only.</p>
        <button type="button" className="btn pri" data-testid="adp-done" onClick={done}>{V2.done}</button>
        {changed ? <button type="button" className="btn sec" data-testid="adp-back" onClick={onBack}>Back to the usual price</button> : null}
      </div>
    </V2Sheet>
  );
}
