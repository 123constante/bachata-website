// The admin "Type" row and its sheets: Repeats, One night, Festival.
// This file only shows things. It moves into the app unchanged; the app passes it the real values.
import { fullDate } from '@/modules/organiser/shared/dateWords';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import '@/modules/organiser/p3/v2/adminBar.css';
import '@/modules/organiser/p3/v2/cancelSheets.css';

export type EventType = 'repeats' | 'oneoff' | 'festival';
/** A date that is today or later and not cancelled. */
export type ComingDate = { id: string; date: string; booked: number };

export type TypeStep =
  | { kind: 'closed' }
  | { kind: 'choose' }
  | { kind: 'pick'; keep: string | null }
  | { kind: 'confirm'; to: EventType; keep: string | null; busy?: boolean; failed?: string; reload?: boolean }
  | { kind: 'refused' }
  | { kind: 'repeat' };

export const TYPE_WORD: Record<EventType, string> = { repeats: 'Repeats', oneoff: 'One night', festival: 'Festival' };
const TYPE_SUB: Record<EventType, string> = {
  repeats: 'Comes back every week or month',
  oneoff: 'Happens on one date',
  festival: 'A weekend or longer, with days and passes',
};
const others = (n: number) => (n === 1 ? 'The other coming date is cancelled.' : `The other ${n} coming dates are cancelled.`);

export function TypeRow({ type, onOpen }: { type: EventType; onOpen: () => void }) {
  return (
    <button type="button" className="row" onClick={onOpen} data-testid="admin-type">
      <span><b>Type</b><span className="ap-only-s">{TYPE_WORD[type]}</span></span><span className="chev">&rsaquo;</span>
    </button>
  );
}

export function TypeSheets({ type, coming, dateCount, today, step, onStep, onSave, onReload }: {
  type: EventType;
  coming: ComingDate[];
  /** Every date the event has, past ones too: a festival holds one. */
  dateCount: number;
  today: string;
  step: TypeStep;
  onStep: (s: TypeStep) => void;
  onSave: (to: EventType, keep: string | null) => void;
  /** After a stale save: read the event again. */
  onReload?: () => void;
}) {
  const close = () => onStep({ kind: 'closed' });
  const choose = (to: EventType) => {
    if (to === type) return close();
    if (to === 'festival' && dateCount > 1) return onStep({ kind: 'refused' });
    if (to === 'repeats' && type === 'oneoff') return onStep({ kind: 'repeat' });
    if (to === 'oneoff' && coming.length > 1) return onStep({ kind: 'pick', keep: null });
    onStep({ kind: 'confirm', to, keep: coming[0]?.id ?? null });
  };
  const open = step.kind !== 'closed' && step.kind !== 'repeat';
  const title = step.kind === 'pick' ? 'Which date do you keep?' : step.kind === 'refused' ? 'Cannot make it a festival' : step.kind === 'confirm' ? `Change to ${TYPE_WORD[step.to].toLowerCase()}` : 'Type';

  let body = null;
  if (step.kind === 'choose') {
    body = (
      <>
        {(Object.keys(TYPE_WORD) as EventType[]).map((t) => (
          <button key={t} type="button" className="as-move" aria-pressed={t === type} onClick={() => choose(t)}>
            <strong>{TYPE_WORD[t]}{t === type ? ' ✓' : ''}</strong><span>{TYPE_SUB[t]}</span>
          </button>
        ))}
      </>
    );
  } else if (step.kind === 'pick') {
    body = (
      <div className="stop-sheet">
        <p className="stop-note">Only today or a later date can be kept.</p>
        <div className="stop-checks" role="radiogroup" aria-label="Date to keep">
          {coming.map((d) => (
            <label key={d.id} className="stop-check">
              <input type="radio" name="keep-date" checked={step.keep === d.id} onChange={() => onStep({ kind: 'pick', keep: d.id })} />
              <span>{fullDate(d.date, today)}</span>
              {d.booked > 0 && <em>{d.booked} booked</em>}
            </label>
          ))}
        </div>
        <div style={{ position: 'sticky', bottom: 0, background: '#FFFFFF', paddingTop: 8 }}>
          <button type="button" className="as-go" disabled={!step.keep} onClick={() => onStep({ kind: 'confirm', to: 'oneoff', keep: step.keep })}>Next</button>
        </div>
      </div>
    );
  } else if (step.kind === 'confirm') {
    const kept = coming.find((d) => d.id === step.keep);
    const lost = step.to === 'oneoff' ? coming.filter((d) => d.id !== step.keep) : [];
    const booked = lost.filter((d) => d.booked > 0);
    const people = booked.reduce((n, d) => n + d.booked, 0);
    // Cutting a repeating event to one night needs a date to keep: with none coming, the button is off and says why.
    const noDate = step.to === 'oneoff' && type === 'repeats' && !kept;
    body = (
      <>
        {step.to === 'oneoff' && kept && <p className="as-ask">You keep {fullDate(kept.date, today)}.</p>}
        {lost.length > 0 && <p className="as-ask">{others(lost.length)} Past nights stay.</p>}
        {people > 0 && <p className="as-note">{people} {people === 1 ? 'person' : 'people'} booked on {booked.length} cancelled {booked.length === 1 ? 'date' : 'dates'}.</p>}
        {lost.length === 0 && <p className="as-ask">Dancers will see this as {step.to === 'festival' ? 'a festival' : step.to === 'oneoff' ? 'one night' : 'a repeating event'}.</p>}
        {noDate && <p className="as-note">Only today or a later date can be kept.</p>}
        {step.failed && <p className="as-note" role="alert">{step.failed}</p>}
        <button type="button" className="as-go" disabled={step.busy || noDate} onClick={() => (step.reload ? onReload?.() : onSave(step.to, step.keep))}>{step.busy ? <>Saving&hellip;</> : step.reload ? 'Reload' : step.failed ? 'Try again' : 'Change it'}</button>
      </>
    );
  } else if (step.kind === 'refused') {
    body = (
      <>
        <p className="as-ask">A festival holds one date. Make a new event instead.</p>
        <p className="as-ask">Nothing was changed.</p>
        <button type="button" className="as-go" onClick={close}>OK</button>
      </>
    );
  }
  return <V2Sheet open={open} title={title} onClose={close}>{body}</V2Sheet>;
}
