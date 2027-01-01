// The ONE private lessons picker: the drawn question and its three screens, filled and checked in one place.
// Used by the sign-up journey (TeacherDancerJourney) and the teacher area (LessonsPage). Saving is the caller's.
import { AREA_MAX, areaProblem, lessonFields, lessonsAnswer, savedContacts } from './journeyState';
import type { JourneyAnswers } from './draft';
import { ASK_WAYS, askHref } from './privateAsk';
import { withUkCode } from '@/lib/phoneRules';
import { Problem, flip, type Fault } from './questionsParts';
import { PrivateArea, PrivateAsk, PrivateKinds, PrivateYesNo } from './views/PrivateLessons';

export type LessonScreen = 'private' | 'p1' | 'p2' | 'p3';

type Props = {
  step: LessonScreen;
  j: JourneyAnswers;
  details: Record<string, unknown>;
  contacts: { whatsapp: string | null; instagram: string | null };
  n?: number | string;
  busy: boolean;
  fault: Fault | null;
  onChange: (p: Partial<JourneyAnswers>) => void;
  onRefuse: (text: string) => void;
  /** The screen passed its check: save it and go on. */
  onSave: () => void;
  /** "Skip for now" on the three screens after "yes". */
  onSkip: () => void;
  onBack: () => void;
};

export function LessonStep({ step, j, details, contacts, n, busy, fault, onChange, onRefuse, onSave, onSkip, onBack }: Props) {
  const shell = { n, busy, onBack, onSkip };
  if (step === 'private') {
    return <PrivateYesNo n={n} busy={busy} onBack={onBack} extra={<Problem fault={fault} busy={busy} again={onSave} />} answer={lessonsAnswer(j, details)} onAnswer={(a) => onChange({ priv: a })} onNext={onSave} />;
  }
  const f = lessonFields(j, details);
  if (step === 'p1') {
    return <PrivateKinds {...shell} extra={<Problem fault={fault} busy={busy} again={onSave} />} kinds={f.kinds} places={f.places} facts={f.facts} teaches={f.teaches} onKind={(v) => onChange({ kinds: flip(f.kinds, v) })} onPlace={(v) => onChange({ places: flip(f.places, v) })} onFact={(v) => onChange({ facts: flip(f.facts, v) })} onTeach={(v) => onChange({ teaches: v })} onNext={onSave} />;
  }
  if (step === 'p2') {
    const onNext = () => { const wrong = areaProblem(j, details); if (wrong) onRefuse(wrong); else onSave(); };
    return <PrivateArea {...shell} extra={<Problem fault={fault} busy={busy} again={onNext} />} places={f.places} area={f.area} miles={f.miles} price={f.price} first={f.first} plan={f.plan} onArea={(v) => onChange({ area: v.slice(0, AREA_MAX) })} onMiles={(v) => onChange({ miles: v })} onPrice={(v) => onChange({ price: v })} onFirst={(v) => onChange({ first: v })} onPlan={(v) => onChange({ firstPlan: v })} onNext={onNext} />;
  }
  const way = j.way ?? ASK_WAYS.find((a) => a.way === details.ask_choice)?.way ?? null;
  const saved = savedContacts(contacts);
  const values = j.ways ?? { whatsapp: contacts.whatsapp ?? '', instagram: contacts.instagram ?? '' };
  const onNext = () => {
    const typed = way && (saved[way] || values[way]);
    if (!way || !typed || !askHref(way, way === 'whatsapp' ? withUkCode(typed) : typed)) return onRefuse(ASK_WAYS.find((a) => a.way === way)?.bad ?? 'Pick one way.');
    onSave();
  };
  return <PrivateAsk {...shell} extra={<Problem fault={fault} busy={busy} again={onNext} />} way={way} saved={saved} values={values} onWay={(w) => onChange({ way: w })} onValue={(w, v) => onChange({ ways: { ...values, [w]: v } })} onNext={onNext} />;
}
