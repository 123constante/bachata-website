import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import { ForContext } from '@/modules/organiser/p3/new/forStore';
import { Shell } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import type { CreateKind } from '@/modules/organiser/p3/new/model';
import './whoFor.css';

/*
 * Step 1 of New event: "How often?" in place of the kind tiles. Show-only: what Next does comes in as a prop.
 */
export type How = 'once' | 'repeats' | 'dates';
export type Every = 'week' | 'fortnight' | 'month';

/** The nearest kind the app already knows. */
export function kindFor(how: How, every: Every): CreateKind {
  if (how === 'dates') return 'other_dates';
  if (how === 'repeats') return every === 'month' ? 'monthly' : 'weekly';
  return 'one_date';
}

function Choice({ on, label, note, disabled, onClick }: { on: boolean; label: string; note?: string; disabled?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className="p3-ask-choice" aria-pressed={on} disabled={disabled} onClick={onClick}>
      <b>{label}</b>
      {note && <small>{note}</small>}
    </button>
  );
}

export interface Answers { how: How | null; every: Every | null }

interface Props {
  initial: Answers;
  onNext: (answers: { how: How; every: Every }) => void;
  /** Absent = the flyer reader is off, so its button is not shown. */
  onFlyer?: () => void;
  /** A save is running: Next waits for it. */
  busy?: boolean;
}

export function WhatAndWhen({ initial, onNext, onFlyer, busy = false }: Props) {
  const [how, setHow] = useState<How | null>(initial.how);
  const [every, setEvery] = useState<Every | null>(initial.every);
  const admin = useContext(ForContext) !== null; // only the admin's create carries this
  const ready = how !== null && (how !== 'repeats' || every !== null);
  const next = () => { if (ready) onNext({ how, every: every ?? 'week' }); };
  return (
    <Shell title="Your event" small="New event · step 1 of 4" back={{ to: P3_PATHS.events, label: 'Cancel' }} testId="p3-new-kind">
      <section className="p3-ask">
        <h3>How often?</h3>
        <p>A course over several weeks? Tap Repeats or Dates I pick.</p>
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
      {admin && flags.organiserEditorV2
        ? <Link className="p3-link" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }} to={`${P3_PATHS.create}/festival`} data-testid="p3-ask-festival">Festival over several days</Link>
        : <p className="p3-ask-fest">Festival over several days? Coming soon.</p>}
      <button type="button" className="p3-start-main p3-ask-next" disabled={!ready || busy} onClick={next} data-testid="p3-ask-next">Next</button>
      {onFlyer && <button type="button" className="nb-add" onClick={onFlyer} data-testid="p3-new-flyer">Start from a flyer</button>}
    </Shell>
  );
}
