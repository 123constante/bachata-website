// MOCKUP ONLY, and a NEW part that moves into src unchanged once built. Presentational: words, numbers and handlers come
// in as props. The card at the top of one date: what is booked, the moves allowed on it, and what differs from usual.
import { useState } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';

export type DateChange = { label: string; now: string; was: string };

export function DateCard({ label, numbers, cancelled, byHand, course, changes, others, onMove, onCancel, onPutBack, onRemove, onBack, onBackAll, onCopy }: {
  label: string; numbers: string[]; cancelled: boolean; byHand: boolean; course: boolean; changes: DateChange[];
  others: { id: string; label: string }[];
  onMove: () => void; onCancel: () => void; onPutBack: () => void; onRemove: () => void;
  onBack: (what: string) => void; onBackAll: () => void; onCopy: (from: string) => void;
}) {
  const [copy, setCopy] = useState(false);
  return (
    <section className="dc-card" data-testid="dc-card" aria-label="This date">
      <p className="dc-title" role="status">Only {label}. Other dates stay the same.</p>
      <p className="dc-numbers">{numbers.length ? numbers.join(' · ') : 'Nobody booked yet'}</p>
      <div className="dc-moves">
        {cancelled ? (
          <button type="button" className="dc-btn" onClick={onPutBack} data-testid="dc-putback">Put back on</button>
        ) : (
          <>
            <button type="button" className="dc-btn" onClick={onMove} data-testid="dc-move">Move</button>
            {byHand
              ? <button type="button" className="dc-btn dc-red" onClick={onRemove} data-testid="dc-remove">Remove</button>
              : <button type="button" className="dc-btn dc-red" onClick={onCancel} data-testid="dc-cancel">{course ? 'No class this week' : 'Cancel'}</button>}
          </>
        )}
        <button type="button" className="dc-btn" onClick={() => setCopy(true)} data-testid="dc-copy">Copy from a date</button>
      </div>
      {changes.length > 0 && (
        <ul className="dc-changes">
          {changes.map((c) => (
            <li key={c.label}>
              <span><b>{c.label}: {c.now}</b> was {c.was}</span>
              <button type="button" className="dc-link" onClick={() => onBack(c.label)} data-testid="dc-back">Back to usual</button>
            </li>
          ))}
          {changes.length > 1 && <li><button type="button" className="dc-link" onClick={onBackAll} data-testid="dc-back-all">Put all back</button></li>}
        </ul>
      )}
      {copy && (
        <V2Sheet open title={`Copy to ${label}`} onClose={() => setCopy(false)} closeWord="Close" className="as-sheet">
          <p className="as-ask">Which date should this one look like?</p>
          {others.map((o) => (
            <button type="button" key={o.id} className="as-move" onClick={() => { setCopy(false); onCopy(o.label); }} data-testid="dc-from">
              <strong>{o.label}</strong><span>Its venue, times, classes, price and flyer.</span>
            </button>
          ))}
        </V2Sheet>
      )}
    </section>
  );
}
