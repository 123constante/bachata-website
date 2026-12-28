import { useState, type ReactNode } from 'react';
import '@/modules/setup-profile/setupProfile.css';

// Who needs what: every question after the four, in the same poster look.
// Must-answer screens have no onSkip; the rest show "Skip" and "Skip the rest".
// View only: the words, the choices, the answer and the actions all come in as props.

export interface Choice { id: string; name: string }
export interface ChoiceGroup { key: string; label: string; options: readonly Choice[] }

export interface MoreQuestionsProps {
  step: string;
  /** "5 of 7" */
  count: string;
  title: string;
  lead: string;
  /** Why Continue is off (only shown while it is off). */
  reason: string;
  kind: 'list' | 'chips' | 'text' | 'long' | 'lines';
  options?: readonly Choice[];
  /** Something drawn before a choice's name, e.g. its flag. Not passed = the name alone, as before. */
  mark?: (o: Choice) => ReactNode;
  /** A search box above the list; the text is its placeholder. */
  search?: string;
  /** Picked ids (list, chips) or added lines (lines). */
  picked?: readonly string[];
  onPick?: (id: string) => void;
  /** Extra choices that open under the list, e.g. after "Yes" on the partner question. */
  groups?: readonly ChoiceGroup[];
  groupPicked?: Record<string, readonly string[]>;
  onGroupPick?: (key: string, id: string) => void;
  /** Typed answer (text, long). */
  text?: string;
  onText?: (next: string) => void;
  input?: { type?: string; placeholder: string; autoComplete?: string };
  /** Anything more under the answer, e.g. a second optional box. Not passed = nothing, as before. */
  below?: ReactNode;
  /** An on/off row under the typed answer. */
  toggle?: { label: string; on: boolean; onToggle: () => void };
  onBack: () => void;
  onContinue: () => void;
  onSkip?: () => void;
  /** Ends the optional questions. Shown only with onSkip. */
  onSkipRest?: () => void;
  /** The list is on its way. */
  loading?: boolean;
  /** The list did not load: says so, with a retry. */
  onReload?: () => void;
  saving?: boolean;
  error?: string | null;
}

export function MoreQuestions({
  step, count, title, lead, reason, kind, options = [], mark, search, picked = [], onPick, groups = [], groupPicked = {}, onGroupPick,
  text = '', onText, input, toggle, below, onBack, onContinue, onSkip, onSkipRest, loading = false, onReload, saving = false, error = null,
}: MoreQuestionsProps) {
  const [query, setQuery] = useState('');
  // A line typed but not yet added is the parent's text, so Back and return keep it.
  const line = kind === 'lines' ? text : '';
  const typed = kind === 'text' || kind === 'long';
  const empty = typed
    ? text.trim() === ''
    : (picked.length === 0 && line.trim() === '') || groups.some((g) => !groupPicked[g.key]?.length);
  const off = empty || saving;
  const wanted = query.trim().toLowerCase();
  const shown = wanted ? options.filter((o) => o.name.toLowerCase().includes(wanted)) : options;
  const addLine = () => {
    // Submit calls this on every kind: only 'lines' may clear the parent's text.
    if (kind !== 'lines') return;
    if (line.trim() && !picked.includes(line.trim())) onPick?.(line.trim());
    onText?.('');
  };
  const choice = (o: Choice, on: boolean, tap: () => void) => (
    <button key={o.id} type="button" className={on ? 'f sel' : 'f'} aria-pressed={on} onClick={tap}>{mark?.(o)}{o.name}</button>
  );

  return (
    <form className="spf pq" data-testid="poster-questions" data-step={step} onSubmit={(e) => { e.preventDefault(); if (off) return; addLine(); onContinue(); }}>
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
        {(kind === 'list' || kind === 'chips') && shown.map((o) => choice(o, picked.includes(o.id), () => onPick?.(o.id)))}
        {loading && <p className="why" role="status">Loading&hellip;</p>}
        {!loading && onReload && (
          <>
            <p role="alert" className="err">We couldn&rsquo;t load the list. Check your connection and try again.</p>
            <button type="button" className="f" onClick={onReload}>Try again</button>
          </>
        )}
        {search && !loading && !onReload && shown.length === 0 && <p className="why">Nothing found.</p>}
        {groups.map((g) => (
          <div key={g.key} role="group" aria-label={g.label}>
            <p className="lead">{g.label}</p>
            {g.options.map((o) => choice(o, groupPicked[g.key]?.includes(o.id) ?? false, () => onGroupPick?.(g.key, o.id)))}
          </div>
        ))}
        {kind === 'text' && (
          <input className="f" type={input?.type ?? 'text'} autoCapitalize="none" autoComplete={input?.autoComplete ?? 'off'} aria-label={title} placeholder={input?.placeholder} value={text} onChange={(e) => onText?.(e.target.value)} />
        )}
        {kind === 'long' && (
          <textarea className="f" rows={5} aria-label={title} placeholder={input?.placeholder} value={text} onChange={(e) => onText?.(e.target.value)} />
        )}
        {kind === 'lines' && (
          <>
            {picked.map((p) => (
              <button key={p} type="button" className="f sel" aria-label={`Remove ${p}`} onClick={() => onPick?.(p)}>{p} &times;</button>
            ))}
            <input className="f" aria-label={title} placeholder={input?.placeholder} value={line} onChange={(e) => onText?.(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLine(); } }} />
            <button type="button" className="f ghost" disabled={!line.trim()} onClick={addLine}>+ Add</button>
          </>
        )}
        {toggle && (
          <button type="button" role="switch" aria-checked={toggle.on} className={toggle.on ? 'f sel' : 'f'} onClick={toggle.onToggle}>{toggle.label}: {toggle.on ? 'On' : 'Off'}</button>
        )}
        {below}
      </div>
      {error && <p role="alert" className="err">{error}</p>}
      <button type="submit" className={off ? 'go off' : 'go'} disabled={off}>{saving ? 'Saving\u2026' : 'Continue'}</button>
      {onSkip && <button type="button" className="q" disabled={saving} onClick={onSkip}>Skip</button>}
      {onSkip && onSkipRest && <button type="button" className="q" disabled={saving} onClick={onSkipRest}>Skip the rest</button>}
      {empty && !onSkip && <p className="why">{reason}</p>}
    </form>
  );
}
