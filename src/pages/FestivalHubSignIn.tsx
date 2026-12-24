// The festivals page's half of the sign-in popup (flags.signinPopup). Lazy as a whole: with the switch off nothing here loads.
import { Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FestivalListItem } from '@/lib/festivalsList';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { clearGoingIntent, useGoingIntentAutoSave, writeGoingIntent } from '@/modules/going/goingIntent';
import type { FestivalNight } from '@/pages/festivalHubNights';

const SignInPopup = lazyWithRetry(() => import('@/components/auth/SignInPopup'));

/** The festival that was tapped, its one night and its going count (null = not known). */
export type FestivalTap = { festival: FestivalListItem; night: FestivalNight; going: number | null };

export const FestivalSignIn = ({ tap, onDone }: { tap: FestivalTap; onDone: () => void }) => {
  const navigate = useNavigate();
  const { festival, night, going } = tap;
  return (
    <Suspense fallback={null}>
      <SignInPopup
        door="fest"
        night={{ name: festival.name, startsAt: night.startsAtLocal, endsAt: night.endsAtLocal, lastDay: festival.end_date, going }}
        returnTo="/festivals"
        onRemember={() => writeGoingIntent({ eventId: festival.id, occurrenceId: night.occurrenceId })}
        onClose={() => { clearGoingIntent(); onDone(); }}
        onSignedIn={(href) => navigate(href, { replace: true })}
        onSignedInElsewhere={onDone}
      />
    </Suspense>
  );
};

/** Back from the sign-in, the remembered tap on THIS festival is saved once (as on the event page). */
export const SaveRememberedTap = (props: Parameters<typeof useGoingIntentAutoSave>[0]) => {
  useGoingIntentAutoSave(props);
  return null;
};
