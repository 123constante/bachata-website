import { useState, type ReactNode } from 'react';
import './setupProfile.css';

// Who needs what: the must-answer questions after the four, in the same poster look. No skip: the questions that can be
// skipped are the cream ExtraScreen (MoreQuestionsFlow).
// View only: the words, the choices, the answer and the actions all come in as props.

export interface Choice { id: string; name: string }

export interface MoreQuestionsProps {
  step: string;
  /** "5 of 7" */
  count: string;
  title: string;
  lead: string;
  /** Why Continue is off (only shown while it is off). */
  reason: string;
  /** This screen draws 'list' and 'text'; the others are the cream screens'. */
  kind: 'list' | 'chips' | 'text' | 'long' | 'lines';
  options?: readonly Choice[];
  /** Something drawn before a choice's name, e.g. its flag. Not passed = the name alone, as before. */
  mark?: (o: Choice) => ReactNode;
  /** A search box above the list; the text is its placeholder. */
  search?: string;
  /** Picked ids (list). */
  picked?: readonly string[];
  onPick?: (id: string) => void;
  /** Typed answer (text). */
  text?: string;
  onText?: (next: string) => void;
  input?: { type?: string; placeholder: string; autoComplete?: string };
  /** Anything more under the answer, e.g. a second optional box. Not passed = nothing, as before. */
  below?: ReactNode;
  /** An on/off row under the typed answer. */
  toggle?: { label: string; on: boolean; onToggle: () => void };
  onBack: () => void;
  onContinue: () => void;
  /** The list is on its way. */
  loading?: boolean;
  /** The list did not load: says so, with a retry. */
  onReload?: () => void;
  saving?: boolean;
  error?: string | null;
}

export function MoreQuestions({
  step, count, title, lead, reason, kind, options = [], mark, search, picked = [], onPick,
  text = '', onText, input, toggle, below, onBack, onContinue, loading = false, onReload, saving = false, error = null,
}: MoreQuestionsProps) {
  const [query, setQuery] = useState('');
  const empty = kind === 'text' ? text.trim() === '' : picked.length === 0;
  const off = empty || saving;
  const wanted = query.trim().toLowerCase();
  const shown = wanted ? options.filter((o) => o.name.toLowerCase().includes(wanted)) : options;
  return (
    <form className="spf pq" data-testid="poster-questions" data-step={step} onSubmit={(e) => { e.preventDefault(); if (!off) onContinue(); }}>
      <div className="top row2">
        <button type="button" className="bk" aria-label="Back" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </button>
        <span className="n">{count}</span>
      </div>
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      {search && (
        <input className="f" type="search" autoComplete="off" aria-label={search} placeholder={search} value={query} onChange={(e) => setQuery(e.target.value)} />
      )}
      <div className="scroll">
        {kind === 'list' && shown.map((o) => (
          <button key={o.id} type="button" className={picked.includes(o.id) ? 'f sel' : 'f'} aria-pressed={picked.includes(o.id)} onClick={() => onPick?.(o.id)}>{mark?.(o)}{o.name}</button>
        ))}
        {loading && <p className="why" role="status">Loading&hellip;</p>}
        {!loading && onReload && (
          <>
            <p role="alert" className="err">We couldn&rsquo;t load the list. Check your connection and try again.</p>
            <button type="button" className="f" onClick={onReload}>Try again</button>
          </>
        )}
        {search && !loading && !onReload && shown.length === 0 && <p className="why">Nothing found.</p>}
        {kind === 'text' && (
          <input className="f" type={input?.type ?? 'text'} autoCapitalize="none" autoComplete={input?.autoComplete ?? 'off'} aria-label={title} placeholder={input?.placeholder} value={text} onChange={(e) => onText?.(e.target.value)} />
        )}
        {toggle && (
          <button type="button" role="switch" aria-checked={toggle.on} className={toggle.on ? 'f sel' : 'f'} onClick={toggle.onToggle}>{toggle.label}: {toggle.on ? 'On' : 'Off'}</button>
        )}
        {below}
      </div>
      {error && <p role="alert" className="err">{error}</p>}
      <button type="submit" className={off ? 'go off' : 'go'} disabled={off}>{saving ? 'Saving\u2026' : 'Continue'}</button>
      {empty && <p className="why">{reason}</p>}
    </form>
  );
}
