import { useEffect, useState } from 'react';
import { NationalityPicker } from '@/components/ui/nationality-picker';
import { loadCountries } from '@/constants/countries';
import { LoadFailedBox } from '@/modules/person-page/restore/StateBoxes';
// Seam file (scripts/dancer-area-isolation-allowlist.json): the one place besides LanguagesStep allowed to import dancer-app.
import { nationalityCodeForPick } from '@/modules/dancer-app/screens/edit/editModel';
import { ProfileStep, type StepProps } from './ProfileStep';

/** value is the stored country code ('' = none yet). Single select from the real searchable list. */
export function NationalityStep({ value, onChange, onContinue, chrome }: StepProps<string>) {
  // The picker has no failed state of its own: a failed list load would leave this required step empty.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void loadCountries().catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [attempt]);
  return (
    <ProfileStep chrome={chrome} heading="Where are your roots?" canContinue={value !== ''} onContinue={onContinue}>
      {failed ? <LoadFailedBox onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }} /> : (
        <NationalityPicker
          value={value || undefined}
          onChange={(pick) => onChange(nationalityCodeForPick(pick))}
          aria-label="Where are your roots?"
          className="min-h-[56px] w-full"
        />
      )}
    </ProfileStep>
  );
}
