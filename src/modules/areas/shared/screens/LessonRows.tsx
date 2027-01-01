// Private lessons, one thing per screen: Yes or No, then Who and where, Area and price, How do students ask.
import { AREA_MAX, lessonFields } from '@/modules/teacher-way-in/journeyState';
import { ASK_WAYS, AT_HOME, FIRST_LESSON, FIRST_PLAN_MAX, LESSON_FACTS, LESSON_KINDS, LESSON_PLACES, TEACH_ROLES, TRAVEL_MILES, areaNeeded } from '@/modules/teacher-way-in/privateAsk';
import { LESSON_ROWS, ROW, type LessonRow } from '../detailsRows';
import { askNow, type Contacts } from '../lessonsRows';
import { Tag } from '../look/parts';
import type { LessonsRowState } from '../useLessonsRow';
import { Chips, Menu } from './RowEditor';

const Group = ({ label, options, picked, onPick }: { label: string; options: readonly string[]; picked: readonly string[]; onPick: (v: string) => void }) => (
  <div><p className="te-lab" style={{ marginBottom: 6 }}>{label}</p><Chips label={label} options={options} picked={picked} onPick={onPick} /></div>
);
const Box = ({ id, label, value, placeholder, onChange, numeric, max }: { id: string; label: string; value: string; placeholder: string; onChange: (v: string) => void; numeric?: boolean; max: number }) => (
  <div><label className="te-label" htmlFor={id}>{label}</label><input id={id} className="th-input" value={value} placeholder={placeholder} maxLength={max} inputMode={numeric ? 'numeric' : undefined} onChange={(e) => onChange(e.target.value)} data-testid={`in-${id}`} /></div>
);
const flip = (all: readonly string[], v: string) => (all.includes(v) ? all.filter((x) => x !== v) : [...all, v]);

export function LessonRows({ row, s, contacts, onOpen }: { row: LessonRow; s: LessonsRowState; contacts: Contacts; onOpen: (row: LessonRow) => void }) {
  const { j, d, change } = s;
  const f = lessonFields(j, d);
  if (row === 'lessons') {
    const answer = j.priv ?? (d.offers_private === true ? 'yes' : d.offers_private === false ? 'no' : null);
    return (
      <>
        {answer === 'yes' && d.offers_private === true ? <p role="status" className="te-center"><Tag tone="ok">Private lessons are on</Tag></p> : null}
        <p className="te-line">{ROW.lessons.help}</p>
        <Chips label="Private lessons" options={[{ value: 'yes', label: 'Yes, I give private lessons' }, { value: 'no', label: 'No, not now' }]} picked={answer ? [answer] : []} onPick={(v) => change({ priv: v === 'yes' ? 'yes' : 'no' })} />
        {answer === 'yes' ? <Menu rows={LESSON_ROWS.map((r) => ({ key: r, label: ROW[r].label, onClick: () => onOpen(r) }))} /> : null}
      </>
    );
  }
  if (row === 'who') {
    return (
      <>
        <Group label="Who do you teach?" options={LESSON_KINDS} picked={f.kinds} onPick={(v) => change({ kinds: flip(f.kinds, v) })} />
        <Group label="Where?" options={LESSON_PLACES} picked={f.places} onPick={(v) => change({ places: flip(f.places, v) })} />
        <Group label="Good to know (optional)" options={LESSON_FACTS} picked={f.facts} onPick={(v) => change({ facts: flip(f.facts, v) })} />
        <Group label="I teach (optional)" options={TEACH_ROLES} picked={f.teaches ? [f.teaches] : []} onPick={(v) => change({ teaches: f.teaches === v ? null : v })} />
        {f.kinds.length > 0 && f.places.length > 0 ? null : <p className="te-line">Pick who and where to continue.</p>}
      </>
    );
  }
  if (row === 'area') {
    return (
      <>
        {areaNeeded(f.places) || f.places.length === 0 ? <Box id="area" label="Area you cover" value={f.area} placeholder="For example, North London" max={AREA_MAX} onChange={(v) => change({ area: v.slice(0, AREA_MAX) })} /> : null}
        {f.places.includes(AT_HOME) ? <Group label="How far do you travel? (optional), in miles" options={TRAVEL_MILES.map(String)} picked={f.miles === null ? [] : [String(f.miles)]} onPick={(v) => change({ miles: String(f.miles) === v ? null : Number(v) })} /> : null}
        <Box id="price" label="From, in pounds an hour (optional)" value={f.price} placeholder="60" numeric max={4} onChange={(v) => change({ price: v })} />
        <p className="te-line">Leave it empty and your page says &ldquo;Ask for price&rdquo;.</p>
        <Group label="First lesson (optional)" options={FIRST_LESSON} picked={f.first ? [f.first] : []} onPick={(v) => change({ first: f.first === v ? null : v })} />
        <Box id="note" label="What happens in your first lesson? (optional)" value={f.plan} placeholder="We chat, I watch you dance, we fix one thing" max={FIRST_PLAN_MAX} onChange={(v) => change({ firstPlan: v.slice(0, FIRST_PLAN_MAX) })} />
        <p className="te-line">{f.plan.length} of {FIRST_PLAN_MAX} letters. Students see it on your page.</p>
      </>
    );
  }
  const { way, values } = askNow(j, d, contacts);
  const chosen = ASK_WAYS.find((a) => a.way === way);
  return (
    <>
      <p className="te-line">Your page gets an &ldquo;Ask about lessons&rdquo; button. Pick one way.</p>
      <Chips label="How do students ask?" options={ASK_WAYS.map((a) => ({ value: a.way, label: a.name }))} picked={way ? [way] : []} onPick={(v) => change({ way: v === 'whatsapp' ? 'whatsapp' : 'instagram' })} />
      {chosen ? (
        <>
          <Box id={chosen.way} label={chosen.label} value={values[chosen.way]} placeholder={chosen.placeholder} max={60} onChange={(v) => change({ way: chosen.way, ways: { ...values, [chosen.way]: v } })} />
          <p className="te-line">Students see this {chosen.way === 'whatsapp' ? 'number' : 'name'} on your page.</p>
        </>
      ) : null}
    </>
  );
}
