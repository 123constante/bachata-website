// Drawing only: the real cream question frame (PosterFrame) and the real name step (PosterName) inside the
// dancer app's own wrapper, as /app/welcome draws them. No site header: this screen has none.
import { useEffect, useState } from 'react';
import { EmberWorld } from '@/modules/organiser/ui';
import '@/modules/dancer-app/theme/dancer.css';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { PosterCity, PosterName } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { clearPosterDraft, writePosterDraft } from '@/modules/dancer-app/screens/onboarding/posterDraft';
import { WRAP } from '@/modules/dancer-app/screens/onboarding/ui';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import './posterName.css';

export interface PosterNameScreenProps {
  /** What is in the box when the screen opens (a kept draft, as the real step keeps one). */
  typed: string;
  /** The name stored on the profile today, if any. */
  savedName: string | null;
  /** 'city' = the next question, shown after a save. */
  step: 'name' | 'city';
  failSave: boolean;
  onBack: () => void;
  onSaved: () => void;
}

const DRAW_USER = 'drawing';
const SAVE_FAILED = 'Something went wrong. Check your connection and try again.';

export function PosterNameScreen({ typed, savedName, step, failSave, onBack, onSaved }: PosterNameScreenProps) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  const [profile] = useState(() => {
    if (typed && typed !== savedName) writePosterDraft(DRAW_USER, 'name', { first: typed }, savedName);
    else clearPosterDraft(DRAW_USER, 'name');
    clearPosterDraft(DRAW_USER, 'city');
    return { first_name: savedName, based_city_id: null, city_name: null } as unknown as MyDancerEdit;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    setBusy(true);
    setError(null);
    setTimeout(() => {
      setBusy(false);
      if (failSave) setError(SAVE_FAILED);
      else onSaved();
    }, 350);
  };
  return (
    <EmberWorld data-profile="dancer" className="dancer-app" data-chrome="focus" data-look="poster">
      <div className="da-content" style={{ paddingBottom: 16 }}>
        <section data-testid={`onboarding-${step}`} className={`${WRAP} mx-auto max-w-[520px]`}>
          <PosterFrame n={step === 'name' ? 2 : 3} onBack={onBack}>
            {step === 'name'
              ? <PosterName profile={profile} busy={busy} error={error} plain={false} draftUser={DRAW_USER} onSubmit={save} />
              : <PosterCity profile={profile} busy={false} error={null} plain={false} draftUser={DRAW_USER} onSubmit={() => {}} />}
          </PosterFrame>
        </section>
      </div>
    </EmberWorld>
  );
}
