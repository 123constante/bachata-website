// The card at the top of one date: what is booked, the moves allowed on it, and what differs from usual. Presentational: words,
// numbers and handlers come in as props. Cancel, put back and Remove are the page's own controls, handed in as `children`.
import { useState, type ReactNode } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import './adminBar.css';
import './v2.css';

export type DateChange = { label: string; now: string; was: string };

export function DateCard({ label, numbers, canChange, disabled, line, note, changes, others, onMove, onBack, onCopy, children }: {
  label: string;
  /** Empty: nobody booked. null: the server sent no numbers, so nothing is claimed. */
  numbers: string[] | null;
  /** False on a cancelled, past or ended date: no Move, Copy or Back to usual. */
  canChange: boolean; disabled: boolean;
  /** The loading (or could not load) line. */
  line: string | null;
  /** What the last copy did. */
  note: string | null;
  changes: DateChange[]; others: { id: string; label: string }[];
  onMove: () => void; onBack: (what: string) => void;
  /** Resolves to the words to show in the sheet, or null to close it. */
  onCopy: (from: string) => Promise<string | null>;
  children?: ReactNode;
}) {
  const [copy, setCopy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const pick = async (id: string) => {
    if (sending) return;
    setSending(true); setProblem(null);
    try {
      const p = await onCopy(id);
      if (p === null) setCopy(false); else setProblem(p);
    } finally { setSending(false); }
  };
  return (
    <section className="dc-card" data-testid="dc-card" aria-label="This date">
      <p className="dc-title" role="status">Only {label}. Other dates stay the same.</p>
      {numbers && <p className="dc-numbers" data-testid="dc-numbers">{numbers.length ? numbers.join(' \u00b7 ') : 'Nobody booked yet'}</p>}
      {line && <p className="dc-numbers" data-testid="dc-line">{line}</p>}
      {note && <p className="dc-numbers" role="status" data-testid="dc-note">{note}</p>}
      {canChange && (
        <div className="dc-moves">
          <button type="button" className="dc-btn" disabled={disabled} onClick={onMove} data-testid="dc-move">Move</button>
          <button type="button" className="dc-btn" disabled={disabled} onClick={() => { setProblem(null); setCopy(true); }} data-testid="dc-copy">Copy from a date</button>
        </div>
      )}
      {canChange && changes.length > 0 && (
        <ul className="dc-changes">
          {changes.map((c) => (
            <li key={c.label} data-testid="dc-change">
              <span><b>{c.label}: {c.now}</b> was {c.was}</span>
              <button type="button" className="dc-link" disabled={disabled} aria-label={`${c.label}: back to usual`} onClick={() => onBack(c.label)} data-testid="dc-back">Back to usual</button>
            </li>
          ))}
        </ul>
      )}
      {children}
      {copy && (
        <V2Sheet open title={`Copy to ${label}`} onClose={() => { if (!sending) setCopy(false); }} closeWord="Close" className="as-sheet">
          <p className="as-ask">{others.length ? 'Which date should this one look like?' : 'There is no other date to copy from yet. Add a date first.'}</p>
          {problem && <p className="dc-err" role="alert" data-testid="dc-copy-problem">{problem}</p>}
          {sending && <p role="status" data-testid="dc-copying">Copying&hellip;</p>}
          {others.map((o) => (
            <button type="button" key={o.id} className="as-move" disabled={sending || disabled} onClick={() => void pick(o.id)} data-testid="dc-from">
              <strong>{o.label}</strong><span>Its venue, times, classes, price, flyer, description and ticket link.</span>
            </button>
          ))}
        </V2Sheet>
      )}
    </section>
  );
}
