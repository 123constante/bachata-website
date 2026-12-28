// The teacher way in, after "yes" on the dance partner question: one full journey screen in place of the sheet.
// Props only. Same four answers and the same lists as the live dancer sheet (PosterPartnerSheet); nothing is required.
import type { ReactNode } from 'react';
import { PARTNER_DETAILS_MAX, PARTNER_KINDS_V3, PARTNER_ROLES_V3, PARTNER_YEARS_V3, type PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import { Go, Note, Quiet, Shell } from './Journey';

const pill = { width: 'auto', maxWidth: '100%', minHeight: 44, padding: '6px 14px', fontSize: 15, textAlign: 'left' } as const;
const YEARS = PARTNER_YEARS_V3.map((y) => ({ label: y.id === 'any' ? 'Any' : `${y.label} years`, value: y.id as string }));

const Pills = ({ label, first, opts, on, pick }: { label: string; first?: boolean; opts: readonly { label: string; value: string }[]; on: (v: string) => boolean; pick: (v: string) => void }) => (
  <div role="group" aria-label={label}>
    <p style={{ margin: first ? '0 0 8px' : '14px 0 8px', fontSize: 13, lineHeight: '18px', fontWeight: 700, color: '#151311' }}>{label}</p>
    <div className="poster-signup-chips" style={{ gap: 8 }}>
      {opts.map((o) => (
        <button key={o.value} type="button" aria-pressed={on(o.value)} className="poster-signup-o" data-testid={`partner-pill-${o.label}`} onClick={() => pick(o.value)} style={pill}>{o.label}</button>
      ))}
    </div>
  </div>
);

/** Every answer is optional; a second tap on a picked pill takes it off. Skip goes on with "yes" alone. */
export const PartnerIdeal = ({ n, draft, busy, extra, error, onChange, onNext, onSkip, onBack }: { n?: number | string; draft: PartnerDraftV3; busy?: boolean; extra?: ReactNode; error?: string | null; onChange: (d: PartnerDraftV3) => void; onNext: () => void; onSkip: () => void; onBack: () => void }) => (
  <Shell n={n} onBack={onBack} title="Your ideal partner" line="This shows on your page. Answer what you like.">
    <Pills first label="What for? Tick all that fit." opts={PARTNER_KINDS_V3} on={(v) => draft.kinds.includes(v)} pick={(v) => onChange({ ...draft, kinds: draft.kinds.includes(v) ? draft.kinds.filter((x) => x !== v) : [...draft.kinds, v] })} />
    <Pills label="Their role" opts={PARTNER_ROLES_V3} on={(v) => draft.role === v} pick={(v) => onChange({ ...draft, role: draft.role === v ? null : v })} />
    <Pills label="How long they have danced" opts={YEARS} on={(v) => draft.years === v} pick={(v) => onChange({ ...draft, years: draft.years === v ? null : (v as PartnerDraftV3['years']) })} />
    <label style={{ display: 'block', margin: '14px 0 12px' }}>
      <span style={{ display: 'block', fontSize: 13, lineHeight: '18px', fontWeight: 700, color: '#151311', marginBottom: 8 }}>A line to possible partners</span>
      <input className="poster-signup-f" data-testid="partner-details" maxLength={PARTNER_DETAILS_MAX} placeholder="For example, I practise on Tuesdays" value={draft.details} onChange={(e) => onChange({ ...draft, details: e.target.value })} />
    </label>
    {error ? <Note>{error}</Note> : null}
    {extra}
    <Go onClick={onNext} disabled={busy}>Continue</Go>
    <Quiet onClick={onSkip} disabled={busy}>Skip for now</Quiet>
  </Shell>
);
