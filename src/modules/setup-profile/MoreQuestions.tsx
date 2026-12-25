import { useState } from 'react';
import './setupProfile.css';

// Who needs what (drawing): the questions added after the four, in the same poster look.
// View only: the lists, the answer and the actions all come in as props.

export type MoreQuestion = 'nationality' | 'languages' | 'year';

export interface MoreQuestionsProps {
  question: MoreQuestion;
  /** "5 of 7" */
  count: string;
  options: ReadonlyArray<{ id: string; name: string }>;
  picked: readonly string[];
  onPick: (id: string) => void;
  onBack: () => void;
  onContinue: () => void;
  saving?: boolean;
  error?: string | null;
}

const COPY: Record<MoreQuestion, { title: string; lead: string; reason: string; search: string | null }> = {
  nationality: { title: 'Where are your roots?', lead: 'Pick one country. Type to search.', reason: 'Pick a country to continue.', search: 'Search countries' },
  languages: { title: 'Which languages do you speak?', lead: 'Pick every one that applies.', reason: 'Pick at least one to continue.', search: 'Search languages' },
  year: { title: 'How long have you been dancing?', lead: 'A rough answer is fine.', reason: 'Pick one to continue.', search: null },
};

export function MoreQuestions({ question, count, options, picked, onPick, onBack, onContinue, saving = false, error = null }: MoreQuestionsProps) {
  const [query, setQuery] = useState('');
  const copy = COPY[question];
  const off = picked.length === 0 || saving;
  const wanted = query.trim().toLowerCase();
  const shown = wanted ? options.filter((o) => o.name.toLowerCase().includes(wanted)) : options;

  return (
    <form className="spf pq" data-testid="poster-questions" data-step={question} onSubmit={(e) => { e.preventDefault(); if (!off) onContinue(); }}>
      <div className="top row2">
        <button type="button" className="bk" aria-label="Back" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </button>
        <span className="n">{count}</span>
      </div>
      <h1>{copy.title}</h1>
      <p className="lead">{copy.lead}</p>
      {copy.search && (
        <input className="f" type="search" autoComplete="off" aria-label={copy.search} placeholder={copy.search} value={query} onChange={(e) => setQuery(e.target.value)} />
      )}
      <div className="scroll">
        {shown.map((o) => {
          const on = picked.includes(o.id);
          return <button key={o.id} type="button" className={on ? 'f sel' : 'f'} aria-pressed={on} onClick={() => onPick(o.id)}>{o.name}</button>;
        })}
        {shown.length === 0 && <p className="why">Nothing found.</p>}
      </div>
      {error && <p role="alert" className="err">{error}</p>}
      <button type="submit" className={off ? 'go off' : 'go'} disabled={off}>{saving ? 'Saving…' : 'Continue'}</button>
      {picked.length === 0 && <p className="why">{copy.reason}</p>}
    </form>
  );
}
