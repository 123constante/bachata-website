// Passes and pictures. This file only shows things.
import { useState } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { PhotoOrderGrid } from '@/modules/organiser/p3/screens/PhotoOrderGrid';
import { StateCard } from '@/modules/organiser/p3/screens/parts';
import type { Photos } from '@/modules/organiser/p3/model/photoOrder';
import { FestivalRow } from './FestivalPage';
import { dayWord, type Pass, type Sheet } from './festivalModel';
import './festival.css';

const SIGN: Record<string, string> = { GBP: '\u00A3', EUR: '\u20AC', USD: '$' };
const amount = (p: Pass, n: string) => `${SIGN[p.currency] ?? `${p.currency} `}${n}`;
const money = (p: Pass) => (!p.price ? 'No price' : p.early ? `${amount(p, p.early)} early-bird, full ${amount(p, p.price)}` : amount(p, p.price));
const isPrice = (v: string) => /^\d+(\.\d{1,2})?$/.test(v);
const covers = (p: Pass, days: string[]) => (!p.days.length ? 'No day chosen' : p.days.length === days.length ? 'Every day' : p.days.map(dayWord).join(', '));

export function FestivalPasses({ passes, days, dropped, readOnly, sheet, busy, onSheet, onSave, onDelete, onBack }: {
  passes: Pass[]; days: string[]; dropped: string[]; readOnly: boolean; sheet: Sheet; busy: boolean; onSheet: (s: Sheet) => void;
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
          {passes.map((p) => <FestivalRow key={p.id} title={`${p.name} \u00B7 ${money(p)}`} sub={covers(p, days)} onOpen={readOnly ? undefined : () => onSheet({ kind: 'pass', id: p.id })} />)}
        </ul>
      )}
      {!readOnly && <button type="button" className="as-go" onClick={() => onSheet({ kind: 'pass', id: null })}>Add a pass</button>}
      <V2Sheet open={sheet.kind === 'pass'} title={sheet.kind === 'pass' && sheet.id ? 'Pass' : 'Add a pass'} onClose={() => onSheet({ kind: 'closed' })}>
        {sheet.kind === 'pass' && (
          <PassBody first={passes.find((p) => p.id === sheet.id) ?? { id: 'new', name: '', price: '', early: '', currency: 'GBP', note: '', days: [] }}
            isNew={!sheet.id} days={days} failed={sheet.failed} busy={busy} onSave={onSave} onDelete={onDelete} />
        )}
      </V2Sheet>
    </div>
  );
}

function PassBody({ first, isNew, days, failed, busy, onSave, onDelete }: { first: Pass; isNew: boolean; days: string[]; failed?: string; busy: boolean; onSave: (p: Pass) => void; onDelete: (id: string) => void }) {
  const [p, setP] = useState(first);
  const [sure, setSure] = useState(false);
  const set = (patch: Partial<Pass>) => setP((was) => ({ ...was, ...patch }));
  const why = !p.name.trim() ? 'Give the pass a name.' : !isPrice(p.price) ? 'Type the price as a number.' : p.early && !isPrice(p.early) ? 'Type the early-bird price as a number.' : p.early && Number(p.early) >= Number(p.price) ? 'Early-bird must be less than the price.' : !p.days.length ? 'Choose at least one day.' : null;
  return (
    <div className="p3-theme fe-stack">
      <label className="p3-field" htmlFor="fp-name">Name</label>
      <input id="fp-name" className="p3-in" value={p.name} placeholder="Full pass" onChange={(e) => set({ name: e.target.value })} />
      <div className="fe-two">
        <div className="p3-stack-s"><label className="p3-field" htmlFor="fp-price">Price</label>
          <input id="fp-price" className="p3-in" inputMode="decimal" value={p.price} placeholder="95" onChange={(e) => set({ price: e.target.value })} /></div>
        <div className="p3-stack-s"><label className="p3-field" htmlFor="fp-cur">Money</label>
          <select id="fp-cur" className="p3-in" value={p.currency} onChange={(e) => set({ currency: e.target.value })}><option>GBP</option><option>EUR</option>{!['GBP', 'EUR'].includes(first.currency) && <option>{first.currency}</option>}</select></div>
      </div>
      <label className="p3-field" htmlFor="fp-early">Early-bird price (optional)</label>
      <input id="fp-early" className="p3-in" inputMode="decimal" value={p.early} placeholder="80" onChange={(e) => set({ early: e.target.value })} />
      <p className="p3-note">Dancers see this price, with the full price crossed out. Empty it to end early-bird.</p>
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
      <button type="button" className="as-go" disabled={!!why || busy} onClick={() => onSave(p)}>{busy ? 'Saving\u2026' : failed ? 'Try again' : 'Save'}</button>
      {why && <p className="p3-note">{why}</p>}
      {!isNew && <button type="button" className="p3-link p3-danger-t" disabled={busy} onClick={() => (sure ? onDelete(p.id) : setSure(true))}>{sure ? 'Tap again to delete this pass' : 'Delete this pass'}</button>}
    </div>
  );
}

export function FestivalPictures({ photos, readOnly, busy, failed, onRetry, onPhotos, onAdd, onBack }: { photos: Photos; readOnly: boolean; busy: boolean; failed: string | null; onRetry: (() => void) | null; onPhotos: (p: Photos) => void; onAdd: () => void; onBack: () => void }) {
  return (
    <div className="p3-screen fe-stack">
      <button type="button" className="p3-link fe-back" onClick={onBack}>&larr; The festival</button>
      <h2 className="p3-name">Pictures</h2>
      {!photos.cover && !photos.gallery.length
        ? <StateCard title="No pictures yet" testId="fe-pictures-empty"><p>The first picture is the cover dancers see.</p></StateCard>
        : photos.cover && !photos.gallery.length
          // The shared grid never lets a lone cover go and points at a control this screen does not have.
          ? <><div className="p3-photos"><div className="p3-photo"><img src={photos.cover} alt="Cover" loading="lazy" /><span className="p3-photo-badge">Cover</span></div></div>
            {!readOnly && <button type="button" className="p3-link p3-danger-t" disabled={busy} onClick={() => onPhotos({ cover: '', gallery: [] })}>Remove this picture</button>}</>
          : <PhotoOrderGrid photos={photos} off={readOnly || busy} onPhotos={onPhotos} />}
      {busy && <p className="p3-note" role="status">Saving&hellip;</p>}
      {failed && <p className="p3-note p3-danger-t" role="alert">{failed}</p>}
      {failed && onRetry && <button type="button" className="p3-btn p3-btn-line" disabled={busy} onClick={onRetry}>Try again</button>}
      {!readOnly && <button type="button" className="as-go" disabled={busy} onClick={onAdd}>Add pictures</button>}
    </div>
  );
}
