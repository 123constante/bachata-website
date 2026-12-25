import { useEffect, useState } from 'react';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { ProfileStep, type ProfileChrome } from './ProfileStep';
import {
  BIO_MAX, STYLE_OPTIONS, YEAR_BANDS, canContinueExtra, extrasFrom, payloadFor, type ExtraField, type ExtraValues,
} from './extraFields';

// Raffle winner journey: the 4 optional profile questions after the lock, before the QR.
// Every step can be skipped (saves nothing). Continue saves that one field. Back keeps answers.
// Only the extras the profile does not answer yet are asked.

type SaveProfile = (payload: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
const defaultSave: SaveProfile = (payload) => rpcLoose('save_my_dancer_profile_v2', { p_payload: payload });

type Props = {
  /** The profile row read after the lock (my_dancer_edit_v1 shape). */
  row: Record<string, unknown> | null;
  night: { date: string; title: string } | null;
  /** Ask only these (the rest is already required before the lock). */
  only?: readonly ExtraField[];
  /** After the last step (answered or skipped), and on the back arrow of step 1. */
  onDone: () => void;
  save?: SaveProfile;
};

const OPT = 'flex min-h-[74px] w-full items-center justify-between rounded-[16px] border-[1.5px] px-[16px] text-left text-[20px] font-bold';
const optCls = (on: boolean) => `${OPT} ${on ? 'border-[#3ddbb4] bg-[rgba(61,219,180,.12)]' : 'border-[rgba(247,236,217,.16)]'}`;
const Tick = ({ on }: { on: boolean }) => <b aria-hidden="true" className={`text-[#3ddbb4] ${on ? 'visible' : 'invisible'}`}>&#10003;</b>;
const HINT = 'm-0 text-[13.5px] leading-[1.3] text-[rgba(247,236,217,.68)]';

export function ExtraSteps({ row, only, night, onDone, save = defaultSave }: Props) {
  const [{ steps, init }] = useState(() => { const e = extrasFrom(row); return { steps: only ? e.missing.filter((f) => only.includes(f)) : e.missing, init: e.values }; });
  const [index, setIndex] = useState(0);
  const [v, setV] = useState<ExtraValues>(init);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (steps.length === 0) onDone(); }, [steps.length, onDone]);
  if (steps.length === 0) return null;

  const field: ExtraField = steps[index];
  const last = index + 1 >= steps.length;
  const advance = () => { setError(null); if (last) onDone(); else setIndex(index + 1); };
  const chrome: ProfileChrome = {
    index, total: steps.length, intro: null, nightLead: 'You\'re in: ', night,
    onBack: () => { if (busy) return; setError(null); setIndex((i) => Math.max(0, i - 1)); },
    onBackToPick: onDone,
  };
  const next = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const { error: err } = await save(payloadFor(field, v));
      if (err) throw new Error(err.message);
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      setError(m.includes('bio_has_link') ? 'Please take the link or web address out of your bio.'
        : m.includes('bio_too_long') ? 'Your bio is too long. Please shorten it.'
        : 'Could not save. Please try again.');
      setBusy(false);
      return;
    }
    setBusy(false);
    advance();
  };
  const common = {
    chrome, canContinue: canContinueExtra(field, v) && !busy, onContinue: () => { void next(); },
    onSkip: busy ? undefined : advance, continueLabel: last ? 'Finish' : undefined,
  };
  const toggle = (s: string) => setV((p) => ({ ...p, styles: p.styles.includes(s) ? p.styles.filter((x) => x !== s) : [...p.styles, s] }));

  return (
    <div className="flex min-h-full flex-col">
      {error && <p role="alert" className="bg-[#150a1c] px-[20px] pt-[12px] text-[14px] font-semibold text-[#ff5470]">{error}</p>}
      {field === 'dance_started_year' && (
        <ProfileStep key={field} heading="How long have you been dancing?" {...common}>
          <div className="flex flex-col gap-[8px]">
            {YEAR_BANDS.map((b) => (
              <button key={b.id} type="button" aria-pressed={v.band === b.id} onClick={() => setV((p) => ({ ...p, band: b.id }))} className={optCls(v.band === b.id)}>
                {b.label}<Tick on={v.band === b.id} />
              </button>
            ))}
          </div>
        </ProfileStep>
      )}
      {field === 'favorite_styles' && (
        <ProfileStep key={field} heading="Which styles do you dance?" {...common}>
          <p className={HINT}>Pick as many as you like.</p>
          <div className="flex flex-wrap gap-[8px]">
            {STYLE_OPTIONS.map((s) => {
              const on = v.styles.includes(s);
              return (
                <button key={s} type="button" aria-pressed={on} onClick={() => toggle(s)}
                  className={`rounded-full border-[1.5px] px-[16px] py-[12px] text-[16px] font-bold ${on ? 'border-[#3ddbb4] bg-[rgba(61,219,180,.12)]' : 'border-[rgba(247,236,217,.16)]'}`}>
                  {s}
                </button>
              );
            })}
          </div>
        </ProfileStep>
      )}
      {field === 'looking_for_partner' && (
        <ProfileStep key={field} heading="Are you looking for a dance partner?" {...common}>
          <p className={HINT}>Only shown on your profile if you say yes.</p>
          <div className="flex flex-col gap-[8px]">
            {(['yes', 'no'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={v.partner === k} onClick={() => setV((p) => ({ ...p, partner: k }))} className={optCls(v.partner === k)}>
                {k === 'yes' ? 'Yes' : 'No'}<Tick on={v.partner === k} />
              </button>
            ))}
          </div>
        </ProfileStep>
      )}
      {field === 'bio' && (
        <ProfileStep key={field} heading="Say a little about you" {...common}>
          <p className={HINT}>One or two lines. Others see this on your profile.</p>
          <textarea aria-label="Your bio" value={v.bio} maxLength={BIO_MAX} onChange={(e) => setV((p) => ({ ...p, bio: e.target.value }))}
            className="min-h-[150px] w-full resize-none rounded-[16px] border-[1.5px] border-[rgba(247,236,217,.16)] bg-transparent px-[16px] py-[14px] text-[16px] leading-[1.35] text-[#f7ecd9] outline-none" />
          <span className="self-end text-[12.5px] text-[rgba(247,236,217,.68)]">{v.bio.length} / {BIO_MAX}</span>
        </ProfileStep>
      )}
    </div>
  );
}
