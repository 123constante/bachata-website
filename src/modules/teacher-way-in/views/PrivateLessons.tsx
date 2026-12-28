// Private lessons in the teacher way in: one skippable question, then three short screens only after "yes".
// Props only, like Journey.tsx: nothing here saves. Typed text lives with the caller, so an error never clears it.
import type { ReactNode } from 'react';
import { Box, Go, Note, Quiet, Shell } from './Journey';
import { ASK_WAYS, AT_HOME, FIRST_LESSON, FIRST_PLAN_MAX, LESSON_FACTS, LESSON_KINDS, LESSON_PLACES, TEACH_ROLES, TRAVEL_MILES, areaNeeded, type AskWay } from '../privateAsk';

type Common = { n?: number | string; busy?: boolean; extra?: ReactNode; error?: string | null; onNext: () => void; onBack: () => void };

const pill = { width: 'auto', maxWidth: '100%', minHeight: 44, padding: '6px 14px', fontSize: 15, textAlign: 'left' } as const;
const row = { display: 'block', width: '100%', textAlign: 'left', minHeight: 52 } as const;
const Label = ({ first, children }: { first?: boolean; children: ReactNode }) => (
  <p style={{ margin: first ? '0 0 8px' : '16px 0 8px', fontSize: 13, lineHeight: '18px', fontWeight: 700, color: '#151311' }}>{children}</p>
);
const Small = ({ children }: { children: ReactNode }) => (
  <p style={{ margin: '0 0 12px', fontSize: 13, lineHeight: '18px', color: '#6b645b', overflowWrap: 'anywhere' }}>{children}</p>
);

/** Pick one or none: a second tap takes the pick away. */
const One = ({ label, options, picked, onPick }: { label: string; options: readonly string[]; picked: string | null; onPick: (v: string | null) => void }) => (
  <div role="group" aria-label={label}>
    <Label>{label}</Label>
    <div className="poster-signup-chips" style={{ gap: 8 }}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={picked === o} className="poster-signup-o" onClick={() => onPick(picked === o ? null : o)} style={pill}>{o}</button>
      ))}
    </div>
  </div>
);

const Ticks = ({ label, first, options, picked, onToggle }: { label: string; first?: boolean; options: readonly string[]; picked: readonly string[]; onToggle: (v: string) => void }) => (
  <div role="group" aria-label={label}>
    <Label first={first}>{label}</Label>
    <div className="poster-signup-chips" style={{ gap: 8 }}>
      {options.map((o) => (
        <button key={o} type="button" role="checkbox" aria-checked={picked.includes(o)} className="poster-signup-o" onClick={() => onToggle(o)} style={pill}>{o}</button>
      ))}
    </div>
  </div>
);

/** The question itself. Skippable. "Yes" leads to the three screens below; "No" and Skip go straight on. */
export const PrivateYesNo = ({ n, answer, busy, extra, error, onAnswer, onNext, onSkip, onBack }: Common & { answer: 'yes' | 'no' | null; onAnswer: (a: 'yes' | 'no') => void; onSkip: () => void }) => (
  <Shell n={n} onBack={onBack} title="Private lessons?" line="Do you give private lessons? Students can ask you from your page.">
    <div role="radiogroup" aria-label="Private lessons?">
      <button type="button" role="radio" aria-checked={answer === 'yes'} className="poster-signup-o" data-testid="private-yes" onClick={() => onAnswer('yes')} style={row}>Yes, I give private lessons</button>
      <button type="button" role="radio" aria-checked={answer === 'no'} className="poster-signup-o" data-testid="private-no" onClick={() => onAnswer('no')} style={row}>No, not now</button>
    </div>
    {answer === 'yes' ? <p className="poster-signup-why">Next: 3 short screens about your lessons.</p> : null}
    {error ? <Note>{error}</Note> : null}
    {extra}
    <Go onClick={onNext} disabled={busy || answer === null}>Continue</Go>
    <Quiet onClick={onSkip} disabled={busy}>Skip for now</Quiet>
  </Shell>
);

/** Part 1 of 3: who the lessons are for and where (one or more of each), then the optional one-tap facts. */
export const PrivateKinds = ({ n, kinds, places, facts, teaches, busy, extra, error, onKind, onPlace, onFact, onTeach, onNext, onBack }: Common & { kinds: readonly string[]; places: readonly string[]; facts: readonly string[]; teaches: string | null; onKind: (v: string) => void; onPlace: (v: string) => void; onFact: (v: string) => void; onTeach: (v: string | null) => void }) => {
  const ready = kinds.length > 0 && places.length > 0;
  return (
    <Shell n={n} onBack={onBack} title="Who and where?" line="Private lessons, part 1 of 3. Tick all that fit.">
      <Ticks first label="Who do you teach?" options={LESSON_KINDS} picked={kinds} onToggle={onKind} />
      <Ticks label="Where?" options={LESSON_PLACES} picked={places} onToggle={onPlace} />
      <Ticks label="Good to know (optional)" options={LESSON_FACTS} picked={facts} onToggle={onFact} />
      <One label="I teach (optional)" options={TEACH_ROLES} picked={teaches} onPick={onTeach} />
      <div style={{ height: 14 }} />
      {error ? <Note>{error}</Note> : null}
      {extra}
      <Go onClick={onNext} disabled={busy || !ready}>Continue</Go>
      {ready ? null : <p className="poster-signup-why">Pick who and where to continue.</p>}
    </Shell>
  );
};

/** Part 2 of 3: the area (not asked when every lesson is online), how far (only with "Your home"), an optional price and first lesson. */
export const PrivateArea = ({ n, places, area, miles, price, first, plan, busy, extra, error, onArea, onMiles, onPrice, onFirst, onPlan, onNext, onBack }: Common & { places: readonly string[]; area: string; miles: number | null; price: string; first: string | null; /** Optional, kept by the caller so Back and errors never clear it. */ plan: string; onPlan: (v: string) => void; onArea: (v: string) => void; onMiles: (m: number | null) => void; onPrice: (v: string) => void; onFirst: (v: string | null) => void }) => {
  const needArea = areaNeeded(places);
  const ready = !needArea || area.trim() !== '';
  return (
    <Shell n={n} onBack={onBack} title="Area and price" line="Private lessons, part 2 of 3.">
      {needArea ? <Box label="Area you cover" value={area} onChange={onArea} placeholder="For example, North London" /> : null}
      {places.includes(AT_HOME) ? (
        <div role="group" aria-label="How far do you travel?" style={{ marginBottom: 14 }}>
          <Label first>How far do you travel? (optional)</Label>
          <div className="poster-signup-chips" style={{ gap: 8 }}>
            {TRAVEL_MILES.map((m) => (
              <button key={m} type="button" aria-pressed={miles === m} className="poster-signup-o" onClick={() => onMiles(miles === m ? null : m)} style={pill}>{m} miles</button>
            ))}
          </div>
        </div>
      ) : null}
      <Box label="From, in pounds an hour (optional)" value={price} onChange={onPrice} inputMode="numeric" placeholder="60" />
      <Small>Leave it empty and your page says &ldquo;Ask for price&rdquo;.</Small>
      <One label="First lesson (optional)" options={FIRST_LESSON} picked={first} onPick={onFirst} />
      <div style={{ height: 14 }} />
      <Box label="What happens in your first lesson? (optional)" value={plan} onChange={(v) => onPlan(v.slice(0, FIRST_PLAN_MAX))} placeholder="We chat, I watch you dance, we fix one thing" />
      <Small>{plan.length} of {FIRST_PLAN_MAX} letters. Students see it on your page.</Small>
      {error ? <Note>{error}</Note> : null}
      {extra}
      <Go onClick={onNext} disabled={busy || !ready}>Continue</Go>
      {ready ? null : <p className="poster-signup-why">Type your area to continue.</p>}
    </Shell>
  );
};

/**
 * Part 3 of 3: the one way students ask. saved = contacts already on the profile (the WhatsApp asked earlier, a saved
 * Instagram): shown as they are, with no box. A box only when the picked way has nothing saved; each way keeps its own
 * typed text. The sign-in email or phone is never passed in as saved. Teacher details are public: one plain line says so.
 */
export const PrivateAsk = ({ n, way, saved, values, busy, extra, error, onWay, onValue, onNext, onBack }: Common & { way: AskWay | null; saved: Readonly<Partial<Record<AskWay, string>>>; values: Readonly<Record<AskWay, string>>; onWay: (w: AskWay) => void; onValue: (w: AskWay, v: string) => void }) => {
  const chosen = ASK_WAYS.find((a) => a.way === way) ?? null;
  const kept = (w: AskWay) => saved[w]?.trim() || '';
  const filled = chosen !== null && (kept(chosen.way) !== '' || values[chosen.way].trim() !== '');
  const ready = filled;
  return (
    <Shell n={n} onBack={onBack} title="How do students ask?" line={<>Private lessons, part 3 of 3. Your page gets an &ldquo;Ask about lessons&rdquo; button. Pick one way.</>}>
      <div role="radiogroup" aria-label="How do students ask?" style={{ marginBottom: 12 }}>
        {ASK_WAYS.map((a) => (
          <button key={a.way} type="button" role="radio" aria-checked={way === a.way} className="poster-signup-o" data-testid={`ask-${a.way}`} onClick={() => onWay(a.way)} style={row}>
            <span style={{ display: 'block' }}>{a.name}</span>
            <span data-testid={`ask-${a.way}-value`} style={{ display: 'block', fontSize: 13, lineHeight: '18px', fontWeight: 400, color: '#6b645b', overflowWrap: 'anywhere' }}>{kept(a.way) || 'Not added yet'}</span>
          </button>
        ))}
      </div>
      {chosen ? <p data-testid="ask-public" style={{ margin: '0 0 8px', fontSize: 14, lineHeight: '20px', color: '#151311' }}>Students see this {chosen.way === 'whatsapp' ? 'number' : chosen.way === 'email' ? 'email' : 'name'} on your page.</p> : null}
      {chosen && !kept(chosen.way) ? (
        <Box label={chosen.label} value={values[chosen.way]} onChange={(v) => onValue(chosen.way, v)} placeholder={chosen.placeholder} inputMode={chosen.way === 'email' ? 'email' : undefined} />
      ) : null}
      {error ? <Note>{error}</Note> : null}
      {extra}
      <Go onClick={onNext} disabled={busy || !ready}>Continue</Go>
      {ready ? null : <p className="poster-signup-why">{!chosen ? 'Pick one to continue.' : 'Type it to continue.'}</p>}
    </Shell>
  );
};
