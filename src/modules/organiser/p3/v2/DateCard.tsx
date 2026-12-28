// The card at the top of one date: what is booked, the moves allowed on it, and what differs from usual. Presentational: words,
// numbers and handlers come in as props. Cancel, put back and Remove are the page's own controls, handed in as `children`.
import { useState, type ReactNode } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import './adminBar.css';
import './v2.css';

export type DateChange = { label: string; now: string; was: string };
/** `ask`: what a copy would change, nothing sent. `problem`: words to show; `again` when Copy may be tapped once more. */
export type CopyReply = { is: 'done' } | { is: 'ask'; words: string[] } | { is: 'problem'; text: string; again?: true };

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
  /** `shown` null: only reads. A list: copies, if the changes are still exactly those. */
  onCopy: (from: string, shown: string[] | null) => Promise<CopyReply>;
  children?: ReactNode;
}) {
  const [copy, setCopy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [ask, setAsk] = useState<{ id: string; label: string; words: string[] } | null>(null);
  const run = async (from: { id: string; label: string }, shown: string[] | null) => {
    if (sending) return;
    setSending(true); setProblem(null);
    try {
      const r = await onCopy(from.id, shown);
      if (r.is === 'done') { setCopy(false); setAsk(null); return; }
      if (r.is === 'ask') { setAsk({ id: from.id, label: from.label, words: r.words }); if (shown) setProblem('The changes are different now. Check them again.'); return; }
      setProblem(r.text);
      if (!r.again) setAsk(null);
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
          <button type="button" className="dc-btn" disabled={disabled} onClick={() => { setProblem(null); setAsk(null); setCopy(true); }} data-testid="dc-copy">Copy from a date</button>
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
          <p className="as-ask">{ask ? `Copying from ${ask.label} changes:` : others.length ? 'Which date should this one look like?' : 'There is no other date to copy from yet. Add a date first.'}</p>
          {problem && <p className="dc-err" role="alert" data-testid="dc-copy-problem">{problem}</p>}
          {sending && <p role="status" data-testid="dc-copying">{ask ? <>Copying&hellip;</> : <>Reading both dates&hellip;</>}</p>}
          {ask && (
            <>
              <ul className="dc-words" data-testid="dc-words">{ask.words.map((w) => <li key={w}>{w[0].toUpperCase() + w.slice(1)}</li>)}</ul>
              <button type="button" className="dc-go" disabled={sending || disabled} onClick={() => void run(ask, ask.words)} data-testid="dc-copy-go">Copy to this date</button>
              <button type="button" className="dc-again" disabled={sending} onClick={() => { setAsk(null); setProblem(null); }} data-testid="dc-copy-back">Back to the dates</button>
            </>
          )}
          {!ask && others.map((o) => (
            <button type="button" key={o.id} className="as-move" disabled={sending || disabled} onClick={() => void run(o, null)} data-testid="dc-from">
              <strong>{o.label}</strong><span>Its venue, times, classes, price, flyer, description and ticket link.</span>
            </button>
          ))}
        </V2Sheet>
      )}
    </section>
  );
}
