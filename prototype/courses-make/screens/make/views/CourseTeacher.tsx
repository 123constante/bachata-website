import { LEVEL_KEYS, LEVEL_LABEL } from '@/modules/organiser/shared/programmeModel';
import { PeopleGroup } from '@/modules/organiser/p3/v2/PeopleGroup';
import '@/modules/organiser/p3/v2/people.css';
import type { CourseMake } from '../courseMake';
import { CourseStep, Picks, type StepProps } from './parts';

type Value = Pick<CourseMake, 'level' | 'teachers'>;

/** Course screen 3: level and teachers. Both can be left empty. */
export function CourseTeacher({ value: v, onChange, ...step }: StepProps & { value: Value; onChange: (p: Partial<Value>) => void }) {
  return (
    <CourseStep {...step} step={4} title="Level and teacher">
      <div>
        <p className="wk-head">What level is it?</p>
        <Picks label="What level is it?" items={LEVEL_KEYS.map((key) => ({ key, label: key === 'open_level' ? 'All levels' : LEVEL_LABEL[key] }))} on={v.level ? [v.level] : []} onPick={(k) => onChange({ level: v.level === k ? null : k })} />
        {!v.level && <p className="p3-note">You can leave this empty.</p>}
      </div>
      <div className="cm-people">
        <PeopleGroup label="Who teaches?" role="teaching" look="match" people={v.teachers.map((t) => ({ ...t, canRemove: true }))} onIds={new Set(v.teachers.map((t) => t.id))}
          onAdd={(t) => onChange({ teachers: [...v.teachers, t] })} onRemove={(id) => onChange({ teachers: v.teachers.filter((t) => t.id !== id) })} />
      </div>
    </CourseStep>
  );
}
