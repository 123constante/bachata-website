import type { ReactNode } from 'react';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import '@/modules/organiser/p3/new/newNight.css';
import './courses.css';

/** Frame of "Start from a flyer": the photo and its reading are the app's own part. */
export function StartFlyer({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  return (
    <main className="p3-main" data-testid="p3-new-kind">
      <WeekShell back="Back" onBack={onBack} title="New event or course" small="Step 1" className="cm-read">{children}</WeekShell>
    </main>
  );
}
