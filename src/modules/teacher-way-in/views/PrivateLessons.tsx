// Private lessons in the teacher way in: one question, then three short screens only after "yes".
// Props only, like Journey.tsx: nothing here saves. Typed text lives with the caller, so an error never clears it.
import type { ReactNode } from 'react';
import { Chips, JoinBox, JoinGo, JoinQuiet, TeachJoinShell } from './TeachJoinShell';
import { ASK_WAYS, AT_HOME, FIRST_LESSON, FIRST_PLAN_MAX, LESSON_FACTS, LESSON_KINDS, LESSON_PLACES, TEACH_ROLES, TRAVEL_MILES, areaNeeded, type AskWay } from '../privateAsk';

type Common = { n?: number | string; busy?: boolean; extra?: ReactNode; onNext: () => void; onBack: () => void };

const opts = (all: readonly string[]) => all.map((value) => ({ value }));
/** "Skip for now" on the three screens: what is filled in so far stays, and they show as not finished. */
const Foot = ({ busy, off, onNext, onSkip }: { busy?: boolean; off: boolean; onNext: () => void; onSkip?: () => void }) => (
  <><JoinGo onClick={onNext} disabled={busy || off}>Continue</JoinGo>{onSkip ? <JoinQuiet onClick={onSkip} disabled={busy}>Skip for now</JoinQuiet> : null}</>
);

/** The question itself. "Yes" leads to the three screens below; "No" goes straight on. */
export const PrivateYesNo = ({ n, answer, busy, extra, onAnswer, onNext, onBack }: Common & { answer: 'yes' | 'no' | null; onAnswer: (a: 'yes' | 'no') => void }) => (
  <TeachJoinShell bar="About you" n={n} onBack={onBack} big="Private lessons?" line="Do you give private lessons? Students can ask you from your page." foot={<Foot busy={busy} off={answer === null} onNext={onNext} />}>
    <Chips
      label="Private lessons?" hideLabel kind="one" on={(v) => answer === v} pick={(v) => onAnswer(v as 'yes' | 'no')}
      options={[{ value: 'yes', label: 'Yes, I give private lessons', testId: 'private-yes' }, { value: 'no', label: 'No, not now', testId: 'private-no' }]}
    />
    {answer === 'yes' ? <p className="tj-line">Next: 3 short screens about your lessons.</p> : null}
    {extra}
  </TeachJoinShell>
);

/** Part 1 of 3: who the lessons are for and where (one or more of each), then the optional one-tap facts. */
export const PrivateKinds = ({ n, kinds, places, facts, teaches, busy, extra, onKind, onPlace, onFact, onTeach, onNext, onSkip, onBack }: Common & { kinds: readonly string[]; places: readonly string[]; facts: readonly string[]; teaches: string | null; onKind: (v: string) => void; onPlace: (v: string) => void; onFact: (v: string) => void; onTeach: (v: string | null) => void; onSkip: () => void }) => {
  const ready = kinds.length > 0 && places.length > 0;
  return (
    <TeachJoinShell bar="Who and where?" n={n} onBack={onBack} foot={<Foot busy={busy} off={!ready} onNext={onNext} onSkip={onSkip} />}>
      <p className="tj-line">Private lessons, part 1 of 3. Tick all that fit.</p>
      <Chips label="Who do you teach?" options={opts(LESSON_KINDS)} on={(v) => kinds.includes(v)} pick={onKind} />
      <Chips label="Where?" options={opts(LESSON_PLACES)} on={(v) => places.includes(v)} pick={onPlace} />
      <Chips label="Good to know (optional)" options={opts(LESSON_FACTS)} on={(v) => facts.includes(v)} pick={onFact} />
      <Chips label="I teach (optional)" kind="press" options={opts(TEACH_ROLES)} on={(v) => teaches === v} pick={(v) => onTeach(teaches === v ? null : v)} />
      {ready ? null : <p className="tj-line">Pick who and where to continue.</p>}
      {extra}
    </TeachJoinShell>
  );
};

/** Part 2 of 3: the area (not asked when every lesson is online), how far (only with "Your home"), an optional price and first lesson. */
export const PrivateArea = ({ n, places, area, miles, price, first, plan, busy, extra, onArea, onMiles, onPrice, onFirst, onPlan, onNext, onSkip, onBack }: Common & { places: readonly string[]; area: string; miles: number | null; price: string; first: string | null; /** Optional, kept by the caller so Back and errors never clear it. */ plan: string; onPlan: (v: string) => void; onArea: (v: string) => void; onMiles: (m: number | null) => void; onPrice: (v: string) => void; onFirst: (v: string | null) => void; onSkip: () => void }) => {
  const needArea = areaNeeded(places);
  const ready = !needArea || area.trim() !== '';
  return (
    <TeachJoinShell bar="Area and price" n={n} onBack={onBack} foot={<Foot busy={busy} off={!ready} onNext={onNext} onSkip={onSkip} />}>
      <p className="tj-line">Private lessons, part 2 of 3.</p>
      {needArea ? <JoinBox label="Area you cover" value={area} onChange={onArea} placeholder="For example, North London" /> : null}
      {places.includes(AT_HOME) ? (
        <Chips label="How far do you travel? (optional), in miles" kind="press" options={TRAVEL_MILES.map((m) => ({ value: String(m) }))} on={(v) => String(miles) === v} pick={(v) => onMiles(String(miles) === v ? null : Number(v))} />
      ) : null}
      <JoinBox label="From, in pounds an hour (optional)" value={price} onChange={onPrice} inputMode="numeric" placeholder="60" />
      <p className="tj-line">Leave it empty and your page says &ldquo;Ask for price&rdquo;.</p>
      <Chips label="First lesson (optional)" kind="press" options={opts(FIRST_LESSON)} on={(v) => first === v} pick={(v) => onFirst(first === v ? null : v)} />
      <JoinBox label="What happens in your first lesson? (optional)" value={plan} onChange={(v) => onPlan(v.slice(0, FIRST_PLAN_MAX))} placeholder="We chat, I watch you dance, we fix one thing" />
      <p className="tj-line">{plan.length} of {FIRST_PLAN_MAX} letters. Students see it on your page.</p>
      {ready ? null : <p className="tj-line">Type your area to continue.</p>}
      {extra}
    </TeachJoinShell>
  );
};

/**
 * Part 3 of 3: the one way students ask. saved = contacts already on the profile (the WhatsApp asked earlier, a saved
 * Instagram): shown as they are, with no box. A box only when the picked way has nothing saved; each way keeps its own
 * typed text. The sign-in email or phone is never passed in as saved. Teacher details are public: one plain line says so.
 */
export const PrivateAsk = ({ n, way, saved, values, busy, extra, onWay, onValue, onNext, onSkip, onBack }: Common & { way: AskWay | null; saved: Readonly<Partial<Record<AskWay, string>>>; values: Readonly<Record<AskWay, string>>; onWay: (w: AskWay) => void; onValue: (w: AskWay, v: string) => void; onSkip: () => void }) => {
  const chosen = ASK_WAYS.find((a) => a.way === way) ?? null;
  const kept = chosen ? saved[chosen.way]?.trim() || '' : '';
  const ready = chosen !== null && (kept !== '' || values[chosen.way].trim() !== '');
  return (
    <TeachJoinShell bar="How do students ask?" n={n} onBack={onBack} foot={<Foot busy={busy} off={!ready} onNext={onNext} onSkip={onSkip} />}>
      <p className="tj-line">Private lessons, part 3 of 3.</p>
      <p className="tj-line">Your page gets an &ldquo;Ask about lessons&rdquo; button. Pick one way.</p>
      <Chips label="How do students ask?" hideLabel kind="one" options={ASK_WAYS.map((a) => ({ value: a.way, label: a.name, testId: `ask-${a.way}` }))} on={(v) => way === v} pick={(v) => onWay(v as AskWay)} />
      {chosen && kept ? <div><p className="tj-lab">{chosen.label}</p><p data-testid={`ask-${chosen.way}-value`} style={{ fontSize: 16, fontWeight: 700 }}>{kept}</p></div> : null}
      {chosen && !kept ? <JoinBox label={chosen.label} value={values[chosen.way]} onChange={(v) => onValue(chosen.way, v)} placeholder={chosen.placeholder} /> : null}
      {chosen ? <p className="tj-line" data-testid="ask-public">Students see this {chosen.way === 'whatsapp' ? 'number' : 'name'} on your page.</p> : null}
      {extra}
    </TeachJoinShell>
  );
};
