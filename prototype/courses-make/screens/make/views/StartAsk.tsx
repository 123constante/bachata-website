import { Choice } from './parts';
import { EveryRow, StartFrame, type StartProps } from './StartParts';

/** Look 2: event or course is the first question; "How often?" only comes for an event. */
export function StartAsk(p: StartProps) {
  const { value: v, onChange } = p;
  const event = v.what === 'event';
  return (
    <StartFrame {...p} asking={!v.what} course={v.what === 'course'} ready={v.what === 'course' || (event && !!v.how && (v.how !== 'repeats' || !!v.every))}>
      <section className="p3-ask">
        <h3>What are you making?</h3>
        <div className="cm-list">
          <Choice on={event} label="An event" note="People come when they like" onClick={() => onChange({ what: 'event' })} />
          <Choice on={v.what === 'course'} label="A course" note="2 to 16 classes that go together" onClick={() => onChange({ what: 'course' })} />
        </div>
      </section>
      {event && (
        <section className="p3-ask" style={{ margin: 0 }}>
          <h3>How often?</h3>
          <div className="p3-ask-row">
            <Choice on={v.how === 'once'} label="One day only" onClick={() => onChange({ ...v, how: 'once' })} />
            <Choice on={v.how === 'repeats'} label="Repeats" onClick={() => onChange({ ...v, how: 'repeats' })} />
            <Choice on={v.how === 'dates'} label="Dates I pick" onClick={() => onChange({ ...v, how: 'dates' })} />
          </div>
          {v.how === 'repeats' && <EveryRow value={v.every} onPick={(every) => onChange({ ...v, every })} />}
        </section>
      )}
    </StartFrame>
  );
}
