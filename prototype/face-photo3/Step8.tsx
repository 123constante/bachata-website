// Prototype only. Stands in for /app/welcome: the real sign-up frame at step 8 of 9, with the made-up person.
import { useNavigate } from 'react-router-dom';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { PosterPhoto } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { livePhoto, saved } from './fake';

export default function Step8() {
  const navigate = useNavigate();
  return (
    <PosterFrame n={8} onBack={() => undefined}>
      <PosterPhoto photoUrl={saved.url ?? livePhoto} onPickPhoto={() => navigate('/app/me/photo?return=/app/welcome')} onContinue={() => undefined} />
    </PosterFrame>
  );
}
