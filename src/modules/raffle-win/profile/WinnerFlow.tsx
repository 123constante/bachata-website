import { useRef, useState } from 'react';
import { PHONE_TAKEN, finishSaveError, saveProfileFinish, type WinnerKey } from '@/modules/setup-profile/profileFinishApi';
import { yearPayload } from '@/modules/setup-profile/moreQuestionData';
import type { ProfileField } from '../profileFields';
import { ProfileSteps, type ProfileValues } from './ProfileSteps';
import { WinnerExtraStep } from './WinnerExtraStep';

// Everything a winner fills in before the night is locked: the profile steps, then the winner's own questions.
// All required. Each Continue saves its own answer, so coming back by the same link asks only what is left.

type Props = {
  missing: readonly ProfileField[];
  extras: readonly WinnerKey[];
  isNewAccount: boolean;
  night: { date: string; title: string } | null;
  userId: string;
  initial?: Partial<ProfileValues>;
  onDone: () => void;
  onBackToPick: () => void;
};

type Typed = Record<'surname' | 'instagram' | 'phone' | 'bio' | 'year', string>;

export function WinnerFlow({ missing, extras, isNewAccount, night, userId, initial, onDone, onBackToPick }: Props) {
  const [steps] = useState(() => ({ profile: [...missing], extras: [...extras] }));
  const [onExtras, setOnExtras] = useState(steps.profile.length === 0);
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState<Typed>({ surname: '', instagram: '', phone: '', bio: '', year: '' });
  const [styles, setStyles] = useState<string[]>([]);
  const [noInstagram, setNoInstagram] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const sent = useRef<Partial<Record<WinnerKey, string>>>({});
  // The number another account holds: a second tap with it carries on without it. Forgotten on reload.
  const held = useRef<string | null>(null);
  const q = steps.extras[idx] as WinnerKey | undefined;
  const before = steps.profile.length;

  const payload = (k: WinnerKey): Record<string, unknown> => {
    if (k === 'year') return yearPayload(typed.year);
    if (k === 'styles') return { dance_styles: styles };
    if (k === 'instagram' && noInstagram) return { no_instagram: true };
    return { [k]: typed[k].trim() };
  };

  const next = async () => {
    if (!q || busy.current) return;
    const body = payload(q);
    const print = JSON.stringify(body);
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      if (sent.current[q] !== print && held.current !== print) {
        const answer = await saveProfileFinish(body);
        if (answer.notSaved.includes(q)) {
          held.current = print;
          setError(`${PHONE_TAKEN} Or tap ${idx + 1 >= steps.extras.length ? 'Finish' : 'Continue'} again to carry on without it.`);
          return;
        }
        sent.current[q] = print;
        held.current = null;
      }
    } catch (e) {
      setError(finishSaveError(e));
      return;
    } finally {
      busy.current = false;
      setSaving(false);
    }
    if (idx + 1 >= steps.extras.length) onDone();
    else setIdx(idx + 1);
  };

  const back = () => {
    if (busy.current) return;
    setError(null);
    if (idx > 0) setIdx(idx - 1);
    else if (before > 0) setOnExtras(false);
    else onBackToPick();
  };

  return (
    <>
      {/* Kept mounted behind the winner's questions, so Back finds the answers as they were. */}
      {before > 0 && (
        <div hidden={onExtras}>
          <ProfileSteps missing={steps.profile} more={steps.extras.length} isNewAccount={isNewAccount} userId={userId} initial={initial} night={night}
            onDone={() => { if (steps.extras.length > 0) setOnExtras(true); else onDone(); }} onBackToPick={onBackToPick} />
        </div>
      )}
      {onExtras && q && (
        <WinnerExtraStep
          question={q}
          chrome={{ index: before + idx, total: before + steps.extras.length, intro: 'Nearly there. A winner fills in every detail.', night, onBack: back, onBackToPick: back }}
          text={q === 'styles' ? '' : typed[q]}
          onText={(v) => { if (q !== 'styles') setTyped((p) => ({ ...p, [q]: v })); }}
          styles={styles}
          onToggleStyle={(s) => setStyles((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))}
          noInstagram={noInstagram}
          onNoInstagram={setNoInstagram}
          onContinue={() => void next()}
          saving={saving}
          error={error}
        />
      )}
    </>
  );
}
