import { Choice } from '@/modules/organiser/p3/new/course/views/parts';
import { EveryRow, StartFrame, type StartProps } from './StartParts';

/** Step 1: "A course" is a fourth button beside the three of today. The question asks for a kind, so all four answer it. */
export function StartTile(p: StartProps) {
  const { value: v, onChange } = p;
  return (
    <StartFrame {...p} ready={!!v.how && (v.how !== 'repeats' || !!v.every)}>
      <section className="p3-ask">
        <h3>What kind is it?</h3>
        <div className="cm-two" style={{ marginTop: 8 }}>
          <Choice on={v.how === 'once'} label="One day only" onClick={() => onChange({ how: 'once' })} />
          <Choice on={v.how === 'repeats'} label="Repeats" onClick={() => onChange({ how: 'repeats' })} />
          <Choice on={v.how === 'dates'} label="Dates I pick" onClick={() => onChange({ how: 'dates' })} />
          <Choice on={v.how === 'course'} label="A course" note="2 to 16 classes" onClick={() => onChange({ how: 'course' })} />
        </div>
        {v.how === 'repeats' && <EveryRow value={v.every} onPick={(every) => onChange({ ...v, every })} />}
      </section>
    </StartFrame>
  );
}
