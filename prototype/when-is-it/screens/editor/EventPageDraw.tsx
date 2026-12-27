// MOCKUP ONLY. The real organiser edit screen (EditorV2: EventShell, EveryBody, NightBody, NightHub, DatesSheet,
// AddDateForm) on made-up data from workspace.ts. The "When is it?" sheet and the reason sheet sit on top.
// The sheets are still drawn in WhenSheet.tsx (no real "When is it?" part exists yet): see the report.
import { useState } from 'react';
import { EditorV2 } from '@/modules/organiser/p3/v2/EditorV2';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import { TODAY } from '../../shared/dates';
import { workspaceFor } from './workspace';
import { WhenSheet, ReasonSheet } from './WhenSheet';
import type { Scene } from './data';

type Open = 'closed' | 'when' | 'reason';

export function EventPageDraw({ scene }: { scene: Scene }) {
  // A team member's Dates button never opens a sheet; every other scene opens the sheet its state names.
  const openFirst: Open = scene.viewer === 'team' || scene.sheet === 'closed' ? 'closed'
    : scene.sheet === 'reason' || scene.sheet === 'reason-failed' ? 'reason' : 'when';
  const [sheet, setSheet] = useState<Open>(openFirst);
  const [reasonDate, setReasonDate] = useState<string>(scene.reasonDate ?? scene.coming[1] ?? scene.coming[0] ?? TODAY);

  // The "When is it?" sheet stays mounted under the reason sheet, so its unsaved choices survive "Keep it" / Back.
  const askReason = (d: string) => { setReasonDate(d); setSheet('reason'); };

  return (
    <>
      <EditorV2 ws={workspaceFor(scene)} />
      {sheet !== 'closed' && (
        <WhenSheet scene={scene} onClose={() => setSheet('closed')} onAskReason={askReason} />
      )}
      {sheet === 'reason' && (
        <ReasonSheet
          date={reasonDate}
          booked={scene.booked.includes(reasonDate)}
          failed={scene.sheet === 'reason-failed'}
          onClose={() => setSheet('when')}
          onCancel={() => setSheet('closed')}
        />
      )}
    </>
  );
}
