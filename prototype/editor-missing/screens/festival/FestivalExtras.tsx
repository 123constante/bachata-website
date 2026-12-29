// Passes and pictures. This file only shows things.
import { useState } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { PhotoOrderGrid } from '@/modules/organiser/p3/screens/PhotoOrderGrid';
import { StateCard } from '@/modules/organiser/p3/screens/parts';
import type { Photos } from '@/modules/organiser/p3/model/photoOrder';
import { FestivalRow } from './FestivalPage';
import { dayWord, type Pass, type Sheet } from './data';
import './festival.css';

const money = (p: Pass) => `${p.currency === 'EUR' ? '€' : '£'}${p.price}`;
const covers = (p: Pass, days: string[]) => (!p.days.length ? 'No day chosen' : p.days.length === days.length ? 'Every day' : p.days.map(dayWord).join(', '));

export function FestivalPasses({ passes, days, dropped, readOnly, sheet, onSheet, onSave, onDelete, onBack }: {
  passes: Pass[]; days: string[]; dropped: string[]; readOnly: boolean; sheet: Sheet; onSheet: (s: Sheet) => void;
  onSave: (p: Pass) => void; onDelete: (id: string) => void; onBack: () => void;
}) {
  return (
    <div className="p3-screen fe-stack">
      <button type="button" className="p3-link fe-back" onClick={onBack}>&larr; The festival</button>
      <h2 className="p3-name">Passes</h2>
      {dropped.length > 0 && <div className="p3-card" role="alert"><p className="p3-row-t">Check these passes: {dropped.join(', ')}.</p><p className="p3-row-s">Their day is no longer part of the festival. Choose a day again.</p></div>}
      {!passes.length && <StateCard title="No passes yet" testId="fe-passes-empty"><p>Add a full pass, a day pass or a party pass.</p></StateCard>}
      {passes.length > 0 && (
        <ul className="p3-card p3-tight p3-list">
          {passes.map((p) => <FestivalRow key={p.id} title={`${p.name} · ${money(p)}`} sub={covers(p, days)} onOpen={readOnly ? undefined : () => onSheet({ kind: 'pass', id: p.id })} />)}
        </ul>
      )}
      {!readOnly && <button type="button" className="as-go" onClick={() => onSheet({ kind: 'pass', id: null })}>Add a pass</button>}
      <V2Sheet open={sheet.kind === 'pass'} title={sheet.kind === 'pass' && sheet.id ? 'Pass' : 'Add a pass'} onClose={() => onSheet({ kind: 'closed' })}>
        {sheet.kind === 'pass' && (
          <PassBody first={passes.find((p) => p.id === sheet.id) ?? { id: 'new', name: '', price: '', currency: 'GBP', note: '', days: [] }}
            isNew={!sheet.id} days={days} failed={sheet.failed} onSave={onSave} onDelete={onDelete} />
        )}
      </V2Sheet>
    </div>
  );
}

function PassBody({ first, isNew, days, failed, onSave, onDelete }: { first: Pass; isNew: boolean; days: string[]; failed?: string; onSave: (p: Pass) => void; onDelete: (id: string) => void }) {
  const [p, setP] = useState(first);
  const [sure, setSure] = useState(false);
  const set = (patch: Partial<Pass>) => setP((was) => ({ ...was, ...patch }));
  const why = !p.name.trim() ? 'Give the pass a name.' : !/^\d+(\.\d{1,2})?$/.test(p.price) ? 'Type the price as a number.' : !p.days.length ? 'Choose at least one day.' : null;
  return (
    <div className="p3-theme fe-stack">
      <label className="p3-field" htmlFor="fp-name">Name</label>
      <input id="fp-name" className="p3-in" value={p.name} placeholder="Full pass" onChange={(e) => set({ name: e.target.value })} />
      <div className="fe-two">
        <div className="p3-stack-s"><label className="p3-field" htmlFor="fp-price">Price</label>
          <input id="fp-price" className="p3-in" inputMode="decimal" value={p.price} placeholder="95" onChange={(e) => set({ price: e.target.value })} /></div>
        <div className="p3-stack-s"><label className="p3-field" htmlFor="fp-cur">Money</label>
          <select id="fp-cur" className="p3-in" value={p.currency} onChange={(e) => set({ currency: e.target.value })}><option>GBP</option><option>EUR</option></select></div>
      </div>
      <label className="p3-field" htmlFor="fp-note">Note (optional)</label>
      <input id="fp-note" className="p3-in" value={p.note} placeholder="What it includes" onChange={(e) => set({ note: e.target.value })} />
      <span className="p3-field">Days</span>
      <div className="fe-chips">
        {days.map((d) => {
          const on = p.days.includes(d);
          return <button key={d} type="button" className="fe-chip" aria-pressed={on} onClick={() => set({ days: on ? p.days.filter((x) => x !== d) : days.filter((x) => x === d || p.days.includes(x)) })}>{dayWord(d)}</button>;
        })}
      </div>
      {failed && <p className="p3-note p3-danger-t" role="alert">{failed}</p>}
      <button type="button" className="as-go" disabled={!!why} onClick={() => onSave(p)}>{failed ? 'Try again' : 'Save'}</button>
      {why && <p className="p3-note">{why}</p>}
      {!isNew && <button type="button" className="p3-link p3-danger-t" onClick={() => (sure ? onDelete(p.id) : setSure(true))}>{sure ? 'Tap again to delete this pass' : 'Delete this pass'}</button>}
    </div>
  );
}

export function FestivalPictures({ photos, readOnly, onPhotos, onAdd, onBack }: { photos: Photos; readOnly: boolean; onPhotos: (p: Photos) => void; onAdd: () => void; onBack: () => void }) {
  return (
    <div className="p3-screen fe-stack">
      <button type="button" className="p3-link fe-back" onClick={onBack}>&larr; The festival</button>
      <h2 className="p3-name">Pictures</h2>
      {!photos.cover && !photos.gallery.length
        ? <StateCard title="No pictures yet" testId="fe-pictures-empty"><p>The first picture is the cover dancers see.</p></StateCard>
        : <PhotoOrderGrid photos={photos} off={readOnly} onPhotos={onPhotos} />}
      {!readOnly && <button type="button" className="as-go" onClick={onAdd}>Add pictures</button>}
    </div>
  );
}
