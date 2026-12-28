import { blankCreate, changeKind, type CreateDraft } from './model';
import { kindFor, type Answers, type Every, type How } from './WhatAndWhen';

export { kindFor };

/** "How often?", read back from the draft, so Back and a reload show what was picked. */
export function answersOf(d: CreateDraft | null): Answers {
  if (!d) return { how: null, every: null };
  if (d.kind === 'weekly') return { how: 'repeats', every: d.repeat.interval === 2 ? 'fortnight' : 'week' };
  if (d.kind === 'monthly') return { how: 'repeats', every: 'month' };
  return { how: d.kind === 'other_dates' ? 'dates' : 'once', every: null };
}

/** The draft after Next. No class or party is picked on step 1: step 2 adds them, and sessions already added are kept. */
export function saveAnswers(kept: CreateDraft | null, { how, every }: { how: How; every: Every }): CreateDraft {
  const was = answersOf(kept);
  // the same answers again change nothing (a repeat set by hand, like every 3 weeks, stays)
  if (kept && was.how === how && (how !== 'repeats' || was.every === every)) return kept;
  const kind = kindFor(how, every);
  const base = kept ? changeKind(kept, kind) : blankCreate(kind);
  const repeat = kind === 'weekly' ? { ...base.repeat, interval: every === 'fortnight' ? 2 : 1 } : base.repeat;
  return { ...base, sessions: kept?.sessions ?? [], repeat };
}
