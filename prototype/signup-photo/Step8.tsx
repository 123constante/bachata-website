// Prototype only. Stands in for /app/welcome: the real sign-up frame at steps 8 and 9, with the made-up person.
import { useState } from 'react';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { PosterBio, PosterPhoto } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { FaceSendError, type FaceStage } from '@/components/profile/FaceUploader';
import { fakePhotoFlow, livePhoto } from './fake';

const nothing = () => undefined;

export default function Step8() {
  const [step, setStep] = useState(8);
  const [stage, setStage] = useState<FaceStage>('idle');
  const send = async (photo: Blob) => {
    let url: string;
    try { url = await fakePhotoFlow.upload(photo); } catch (err) {
      throw new FaceSendError(err instanceof Error && /session/.test(err.message) ? 'signed-out' : 'upload');
    }
    try { await fakePhotoFlow.save(url, {}); } catch { throw new FaceSendError('save'); }
    setStep(9);
  };
  if (step === 9) {
    return (
      <PosterFrame n={9} onBack={() => setStep(8)}>
        <PosterBio bio="" link="" onBio={nothing} onLink={nothing} badLink={false} onContinue={nothing} onSkip={nothing} />
      </PosterFrame>
    );
  }
  // No Back while the photo is being checked or saved.
  const working = stage === 'checking' || stage === 'saving';
  return (
    <PosterFrame n={8} onBack={working ? undefined : nothing}>
      <PosterPhoto photoUrl={livePhoto} send={send} onSignIn={nothing} onStage={setStage} onContinue={() => setStep(9)} />
    </PosterFrame>
  );
}
