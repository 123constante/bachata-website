// Private lessons in the teacher way in: one skippable question, then three short screens only after "yes".
// Props only, like Journey.tsx: nothing here saves. Typed text lives with the caller, so an error never clears it.
import type { ReactNode } from 'react';
import { Box, Go, Note, Quiet, Shell } from './Journey';
import { ASK_WAYS, AT_HOME, LESSON_KINDS, LESSON_PLACES, TRAVEL_MILES, areaNeeded, type AskWay } from '../privateAsk';

type Common = { n?: number | string; busy?: boolean; extra?: ReactNode; error?: string | null; onNext: () => void; onBack: () => void };

const pill = { width: 'auto', maxWidth: '100%', minHeight: 44, padding: '6px 14px', fontSize: 15, textAlign: 'left' } as const;
const row = { display: 'block', width: '100%', textAlign: 'left', minHeight: 52 } as const;
const Label = ({ first, children }: { first?: boolean; children: ReactNode }) => (
  <p style={{ margin: first ? '0 0 8px' : '16px 0 8px', fontSize: 13, lineHeight: '18px', fontWeight: 700, color: '#151311' }}>{children}</p>
);
const Small = ({ children }: { children: ReactNode }) => (
  <p style={{ margin: '0 0 12px', fontSize: 13, lineHeight: '18px', color: '#6b645b', overflowWrap: 'anywhere' }}>{children}</p>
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

/** Part 1 of 3: who the lessons are for and where. One or more of each. */
export const PrivateKinds = ({ n, kinds, places, busy, extra, error, onKind, onPlace, onNext, onBack }: Common & { kinds: readonly string[]; places: readonly string[]; onKind: (v: string) => void; onPlace: (v: string) => void }) => {
  const ready = kinds.length > 0 && places.length > 0;
  return (
    <Shell n={n} onBack={onBack} title="Who and where?" line="Private lessons, part 1 of 3. Tick all that fit.">
      <Ticks first label="Who do you teach?" options={LESSON_KINDS} picked={kinds} onToggle={onKind} />
      <Ticks label="Where?" options={LESSON_PLACES} picked={places} onToggle={onPlace} />
      {error ? <Note>{error}</Note> : null}
      {extra}
      <Go onClick={onNext} disabled={busy || !ready}>Continue</Go>
      {ready ? null : <p className="poster-signup-why">Pick at least one of each to continue.</p>}
    </Shell>
  );
};

/** Part 2 of 3: the area (not asked when every lesson is online), how far for "Your home", and an optional price. */
export const PrivateArea = ({ n, places, area, miles, price, busy, extra, error, onArea, onMiles, onPrice, onNext, onBack }: Common & { places: readonly string[]; area: string; miles: number | null; price: string; onArea: (v: string) => void; onMiles: (m: number | null) => void; onPrice: (v: string) => void }) => {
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
      <Box label="From, in pounds an hour (optional)" value={price} onChange={onPrice} inputMode="numeric" placeholder="40" />
      <Small>Leave it empty and your page says &ldquo;Ask for price&rdquo;.</Small>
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
 * typed text. The sign-in email or phone is never passed in as saved. Continue needs the "everyone can see it" tick.
 */
export const PrivateAsk = ({ n, way, saved, values, agreed, busy, extra, error, onWay, onValue, onAgree, onNext, onBack }: Common & { way: AskWay | null; saved: Readonly<Partial<Record<AskWay, string>>>; values: Readonly<Record<AskWay, string>>; agreed: boolean; onWay: (w: AskWay) => void; onValue: (w: AskWay, v: string) => void; onAgree: (on: boolean) => void }) => {
  const chosen = ASK_WAYS.find((a) => a.way === way) ?? null;
  const kept = (w: AskWay) => saved[w]?.trim() || '';
  const filled = chosen !== null && (kept(chosen.way) !== '' || values[chosen.way].trim() !== '');
  const ready = filled && agreed;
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
      {chosen && !kept(chosen.way) ? (
        <Box label={chosen.label} value={values[chosen.way]} onChange={(v) => onValue(chosen.way, v)} placeholder={chosen.placeholder} inputMode={chosen.way === 'email' ? 'email' : undefined} />
      ) : null}
      {chosen ? (
        <button type="button" role="checkbox" aria-checked={agreed} className="poster-signup-o" data-testid="ask-agree" onClick={() => onAgree(!agreed)} style={{ ...row, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span aria-hidden="true" style={{ flex: 'none', width: 22, height: 22, borderRadius: 6, border: '2px solid #151311', background: agreed ? '#e23a24' : '#fffaf0', color: '#fffaf0', display: 'grid', placeItems: 'center', fontSize: 15, lineHeight: '15px' }}>{agreed ? '\u2713' : ''}</span>
          <span>Everyone can see my {chosen.name === 'Email' ? 'email' : chosen.name} on my page</span>
        </button>
      ) : null}
      {error ? <Note>{error}</Note> : null}
      {extra}
      <Go onClick={onNext} disabled={busy || !ready}>Continue</Go>
      {ready ? null : <p className="poster-signup-why">{!chosen ? 'Pick one to continue.' : !filled ? 'Type it to continue.' : 'Tick the box to continue.'}</p>}
    </Shell>
  );
};
