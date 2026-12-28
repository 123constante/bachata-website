import { useState } from 'react';
import { Shell } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import type { CreateKind } from '@/modules/organiser/p3/new/model';
import './whoFor.css';

/*
 * Step 1 of New event: two questions in place of the kind tiles. Show-only: what Next does comes in as a prop.
 */
export type What = 'class' | 'party';
export type How = 'once' | 'repeats' | 'dates';
export type Every = 'week' | 'fortnight' | 'month';

/** The nearest kind the app already knows. */
export function kindFor(what: readonly What[], how: How, every: Every): CreateKind {
  if (how === 'dates') return 'other_dates';
  if (how === 'repeats') return every === 'month' ? 'monthly' : 'weekly';
  if (what.length === 2) return 'class_party';
  return what[0] === 'class' ? 'workshop' : 'one_date';
}

function Choice({ on, label, note, disabled, onClick }: { on: boolean; label: string; note?: string; disabled?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className="p3-ask-choice" aria-pressed={on} disabled={disabled} onClick={onClick}>
      <b>{label}</b>
      {note && <small>{note}</small>}
    </button>
  );
}

export function WhatAndWhen({ onNext }: { onNext: (kind: CreateKind, weeksApart: 1 | 2) => void }) {
  const [what, setWhat] = useState<What[]>([]);
  const [how, setHow] = useState<How | null>(null);
  const [every, setEvery] = useState<Every | null>(null);
  const flip = (w: What) => setWhat((now) => (now.includes(w) ? now.filter((x) => x !== w) : [...now, w]));
  const ready = what.length > 0 && how !== null && (how !== 'repeats' || every !== null);
  return (
    <Shell title="Your event" small="New event · step 1 of 4" back={{ to: P3_PATHS.events, label: 'Cancel' }} testId="p3-new-kind">
      <section className="p3-ask">
        <h3>What&rsquo;s on?</h3>
        <p>Tap one or both.</p>
        <div className="p3-ask-row">
          <Choice on={what.includes('class')} label="Class" onClick={() => flip('class')} />
          <Choice on={what.includes('party')} label="Party" onClick={() => flip('party')} />
        </div>
      </section>
      <section className="p3-ask">
        <h3>How often?</h3>
        {what.includes('class') && <p>A course over several weeks? Tap Repeats or Dates I pick.</p>}
        <div className="p3-ask-row">
          <Choice on={how === 'once'} label="One day only" onClick={() => setHow('once')} />
          <Choice on={how === 'repeats'} label="Repeats" onClick={() => setHow('repeats')} />
          <Choice on={how === 'dates'} label="Dates I pick" onClick={() => setHow('dates')} />
        </div>
        {how === 'repeats' && (
          <div className="p3-ask-row">
            <Choice on={every === 'week'} label="Every week" onClick={() => setEvery('week')} />
            <Choice on={every === 'fortnight'} label="Every 2 weeks" onClick={() => setEvery('fortnight')} />
            <Choice on={every === 'month'} label="Every month" note="Like the first Saturday" onClick={() => setEvery('month')} />
          </div>
        )}
      </section>
      {(how === 'repeats' || how === 'dates') && what.includes('class') && (
        <section className="p3-ask">
          <h3>How do dancers pay?</h3>
          <div className="p3-ask-row">
            <Choice on label="Each night" />
            <Choice on={false} label="Whole course" note="Coming soon" disabled />
          </div>
        </section>
      )}
      <p className="p3-ask-fest">Festival over several days? Coming soon.</p>
      <button type="button" className="p3-start-main p3-ask-next" disabled={!ready} onClick={() => ready && onNext(kindFor(what, how, every ?? 'week'), every === 'fortnight' ? 2 : 1)}>Next</button>
    </Shell>
  );
}
