import { Choice } from './parts';
import { EveryRow, StartFrame, type StartProps } from './StartParts';

/** Look 3: today's question first; Repeats and Dates I pick then ask if it is a course. */
export function StartAfter(p: StartProps) {
  const { value: v, onChange } = p;
  const asks = (v.how === 'repeats' && !!v.every) || v.how === 'dates';
  return (
    <StartFrame {...p} course={v.what === 'course'} ready={v.how === 'once' || (asks && !!v.what)}>
      <section className="p3-ask">
        <h3>How often?</h3>
        <div className="p3-ask-row">
          <Choice on={v.how === 'once'} label="One day only" onClick={() => onChange({ how: 'once' })} />
          <Choice on={v.how === 'repeats'} label="Repeats" onClick={() => onChange({ how: 'repeats' })} />
          <Choice on={v.how === 'dates'} label="Dates I pick" onClick={() => onChange({ how: 'dates' })} />
        </div>
        {v.how === 'repeats' && <EveryRow value={v.every} onPick={(every) => onChange({ ...v, every })} />}
      </section>
      {asks && (
        <section className="p3-ask" style={{ margin: 0 }}>
          <h3>Is it a course?</h3>
          <div className="cm-list">
            <Choice on={v.what === 'event'} label="No" note={v.how === 'dates' ? 'Each date is its own event' : 'It keeps going'} onClick={() => onChange({ ...v, what: 'event' })} />
            <Choice on={v.what === 'course'} label="Yes, a course" note="2 to 16 classes that go together" onClick={() => onChange({ ...v, what: 'course' })} />
          </div>
        </section>
      )}
    </StartFrame>
  );
}
