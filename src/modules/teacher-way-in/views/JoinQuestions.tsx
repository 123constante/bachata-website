// The joining questions every dancer is asked too (lead, country, years danced, partner, WhatsApp) plus years taught and
// the ideal partner, in the teacher joining look. The dancer sign-up keeps its own screens. Props only, nothing is saved here.
import { useState, type ReactNode } from 'react';
import { ROLE_CHOICES } from '@/modules/dancer-app/screens/onboarding/model';
import { PARTNER_DETAILS_MAX, PARTNER_KINDS_V3, PARTNER_ROLES_V3, PARTNER_YEARS_V3, type PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';
import type { DanceRole } from '@/modules/dancer-app/api/types';
import { ladderRows } from '@/lib/yearsDancing';
import { Chips, JoinBox, JoinErr, JoinGo, JoinQuiet, TeachJoinShell } from './TeachJoinShell';

type Ask = { n?: number | string; busy?: boolean; /** What went wrong, and the way on. */ extra?: ReactNode; onNext: () => void; onBack: () => void };
const Frame = ({ n, busy, extra, onNext, onBack, title, line, onSkip, children }: Ask & { title: string; line: string; onSkip?: () => void; children: ReactNode }) => (
  <TeachJoinShell
    bar="About you" n={n} onBack={onBack} big={title} line={line}
    foot={<><JoinGo onClick={onNext} disabled={busy}>Continue</JoinGo>{onSkip ? <JoinQuiet onClick={onSkip} disabled={busy}>Skip for now</JoinQuiet> : null}</>}
  >
    {children}
    {extra}
  </TeachJoinShell>
);

export const TeachLead = ({ value, onPick, ...ask }: Ask & { value: DanceRole | null; onPick: (v: DanceRole) => void }) => (
  <Frame {...ask} title="Lead, follow, or both?" line="Helps partners find you.">
    <Chips hideLabel kind="one" label="How you dance" options={ROLE_CHOICES.map((c) => ({ value: c.value, label: c.label, testId: `poster-lead-${c.label.toLowerCase()}` }))} on={(v) => v === value} pick={(v) => onPick(v as DanceRole)} />
  </Frame>
);

type Country = { id: string; name: string };
/** mark = the flag. onReload = the list did not load. */
export const TeachCountry = ({ title, line, options, mark, picked, loading, onReload, onPick, ...ask }: Ask & { title: string; line: string; options: readonly Country[]; mark: (c: Country) => ReactNode; picked: string | null; loading: boolean; onReload?: () => void; onPick: (id: string) => void }) => {
  const [query, setQuery] = useState('');
  const wanted = query.trim().toLowerCase();
  const shown = wanted ? options.filter((o) => o.name.toLowerCase().includes(wanted)) : options;
  const chosen = options.find((o) => o.id === picked);
  return (
    <Frame {...ask} title={title} line={line}>
      <JoinBox label="Search countries" value={query} onChange={setQuery} autoComplete="off" />
      {chosen ? <p className="tj-line" data-testid="country-picked">Picked: <b>{chosen.name}</b></p> : null}
      {loading ? <p className="tj-line" role="status">Loading&hellip;</p> : onReload ? (
        <div><JoinErr>We couldn&rsquo;t load the list. Check your connection and try again.</JoinErr><JoinQuiet onClick={onReload}>Try the list again</JoinQuiet></div>
      ) : shown.length === 0 ? <p className="tj-line">Nothing found.</p> : (
        <div className="tj-card tj-list" role="radiogroup" aria-label={title}>
          {shown.map((o) => <button key={o.id} type="button" role="radio" aria-checked={o.id === picked} className="tj-row" onClick={() => onPick(o.id)}>{mark(o)}<span>{o.name}</span></button>)}
        </div>
      )}
    </Frame>
  );
};

const YEAR_CHIPS = 11;
/** The start year is what is stored. */
export const TeachDanced = ({ year, notYet, onPick, onNotYet, ...ask }: Ask & { year: number | null; notYet: boolean; onPick: (y: number) => void; onNotYet: () => void }) => {
  const all = ladderRows();
  const earlier = all.slice(YEAR_CHIPS);
  return (
    <Frame {...ask} title="How long have you danced?" line="We store the year you started.">
      <Chips
        hideLabel kind="one" label="When you started dancing"
        options={[{ value: 'none', label: <>I don&rsquo;t dance yet</>, testId: 'poster-year-none' }, ...all.slice(0, YEAR_CHIPS).map((r) => ({ value: String(r.year), label: r.label, testId: 'poster-year' }))]}
        on={(v) => (v === 'none' ? notYet : !notYet && v === String(year))} pick={(v) => (v === 'none' ? onNotYet() : onPick(Number(v)))}
      />
      <select className="tj-f" aria-label="Longer ago" data-testid="poster-year-earlier" value={!notYet && earlier.some((r) => r.year === year) ? String(year) : ''} onChange={(e) => { if (e.target.value) onPick(Number(e.target.value)); }}>
        <option value="">Longer ago? Pick a year</option>
        {earlier.map((r) => <option key={r.year} value={r.year}>{r.year}</option>)}
      </select>
    </Frame>
  );
};

export const TeachPartner = ({ answer, onAnswer, ...ask }: Ask & { answer: PartnerDraftV3['answer']; onAnswer: (a: 'yes' | 'no') => void }) => (
  <Frame {...ask} title="Looking for a dance partner?" line="Say yes and we show you to dancers who want a partner.">
    <Chips hideLabel kind="one" label="Looking for a dance partner" options={[{ value: 'yes', label: 'Yes, I am', testId: 'poster-partner-yes' }, { value: 'no', label: 'No, just social dancing', testId: 'poster-partner-no' }]} on={(v) => v === answer} pick={(v) => onAnswer(v as 'yes' | 'no')} />
  </Frame>
);

export const TeachWhatsapp = ({ title, whatsapp, instagram, onWhatsapp, onInstagram, ...ask }: Ask & { title: string; whatsapp: string; instagram: string; onWhatsapp: (v: string) => void; onInstagram: (v: string) => void }) => (
  <Frame {...ask} title={title} line="Students see this number on your page.">
    <JoinBox label="WhatsApp number" value={whatsapp} onChange={onWhatsapp} inputMode="tel" autoComplete="tel" placeholder="+44 7700 900123" onEnter={ask.onNext} />
    <div>
      <JoinBox label="Instagram name (optional)" value={instagram} onChange={onInstagram} autoComplete="off" placeholder="@yourname" onEnter={ask.onNext} />
      <p className="tj-small" style={{ marginTop: 6 }}>Students see it on your page.</p>
    </div>
  </Frame>
);

export const TeachYears = ({ value, onChange, onSkip, ...ask }: Ask & { value: string; onChange: (v: string) => void; onSkip: () => void }) => (
  <Frame {...ask} onSkip={onSkip} title="How long have you taught?" line="Students see this on your page.">
    <JoinBox label="Years teaching" value={value} onChange={onChange} inputMode="numeric" onEnter={ask.onNext} />
  </Frame>
);

const YEARS = PARTNER_YEARS_V3.map((y) => ({ label: y.id === 'any' ? 'Any' : `${y.label} years`, value: y.id as string }));
const tagged = (all: readonly { label: string; value: string }[]) => all.map((o) => ({ ...o, testId: `partner-pill-${o.label}` }));
/** After "yes" on the partner question. Every answer is optional; a second tap takes a pick off. */
export const TeachIdealPartner = ({ draft, onChange, onSkip, ...ask }: Ask & { draft: PartnerDraftV3; onChange: (d: PartnerDraftV3) => void; onSkip: () => void }) => (
  <Frame {...ask} onSkip={onSkip} title="Your ideal partner" line="This shows on your page. Answer what you like.">
    <Chips kind="press" label="What for? Tick all that fit." options={tagged(PARTNER_KINDS_V3)} on={(v) => draft.kinds.includes(v)} pick={(v) => onChange({ ...draft, kinds: draft.kinds.includes(v) ? draft.kinds.filter((x) => x !== v) : [...draft.kinds, v] })} />
    <Chips kind="press" label="Their role" options={tagged(PARTNER_ROLES_V3)} on={(v) => draft.role === v} pick={(v) => onChange({ ...draft, role: draft.role === v ? null : v })} />
    <Chips kind="press" label="How long they have danced" options={tagged(YEARS)} on={(v) => draft.years === v} pick={(v) => onChange({ ...draft, years: draft.years === v ? null : (v as PartnerDraftV3['years']) })} />
    <JoinBox label="A line to possible partners" data-testid="partner-details" value={draft.details} maxLength={PARTNER_DETAILS_MAX} placeholder="For example, I practise on Tuesdays" onChange={(v) => onChange({ ...draft, details: v })} />
  </Frame>
);
