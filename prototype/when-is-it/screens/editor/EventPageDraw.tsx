// MOCKUP ONLY. The real organiser edit screen (EditorV2: EventShell, EveryBody, NightBody, NightHub, DatesSheet,
// AddDateForm) on made-up data from workspace.ts. The "When is it?" sheet and the reason sheet sit on top.
// DatesSheet is swapped for ./DatesSheet.tsx, so the real "Add a date" chip opens the drawn sheet.
// The sheets are still drawn in WhenSheet.tsx (no real "When is it?" part exists yet): see the report.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EditorV2 } from '@/modules/organiser/p3/v2/EditorV2';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import { OpenWhen } from './DatesSheet';
import { TODAY } from '../../shared/dates';
import { workspaceFor } from './workspace';
import { WhenSheet, ReasonSheet } from './WhenSheet';
import type { Scene } from './data';

type Open = 'closed' | 'when' | 'reason';

export function EventPageDraw({ scene }: { scene: Scene }) {
  // A team member never gets the sheet; every other scene opens the sheet its state names.
  const openFirst: Open = scene.viewer === 'team' || scene.sheet === 'closed' ? 'closed'
    : scene.sheet === 'reason' || scene.sheet === 'reason-failed' ? 'reason' : 'when';
  const [sheet, setSheet] = useState<Open>(openFirst);
  const [reasonDate, setReasonDate] = useState<string>(scene.reasonDate ?? scene.coming[1] ?? scene.coming[0] ?? TODAY);

  // The "When is it?" sheet stays mounted under the reason sheet, so its unsaved choices survive "Keep it" / Back.
  const askReason = (d: string) => { setReasonDate(d); setSheet('reason'); };

  const [cancelledNow, setCancelledNow] = useState<{ date: string; reason: string }[]>([]);
  const [savedNote, setSavedNote] = useState(false);
  // Cancel with a reason goes back to the date sheet, which stayed mounted: other unsaved choices are intact.
  const cancelNight = (reason: string) => {
    setCancelledNow((c) => [...c, { date: reasonDate, reason }]);
    if (scene.sheet === 'reason-failed') setSavedNote(true);
    setSheet('when');
  };

  // Scenes that start closed sit on the real "Every <day>" tab, where the "Add a date" chip is the way to the sheet.
  // The restore scene stays on the night tab: the real page has its own "Put ... back on" button there.
  const [, setParams] = useSearchParams();
  useEffect(() => {
    const every = scene.sheet === 'closed' && scene.id !== 'cancelled-night-restore';
    setParams(every ? { tab: 'every' } : {}, { replace: true });
  }, [scene.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const closeDates = useRef<(() => void) | null>(null);
  const openWhen = (close: () => void) => {
    if (scene.viewer === 'team') { close(); return; }
    closeDates.current = close;
    setSheet('when');
  };
  const closeAll = () => { setSheet('closed'); closeDates.current?.(); closeDates.current = null; };

  return (
    <>
      {/* A team member reads the page but cannot change dates: the real page is shown, not tappable. */}
      {scene.viewer === 'team' && <p className="mk-team-why">Only the organiser can change dates</p> /* NEW COPY: owner pick needed */}
      <div className={scene.viewer === 'team' ? 'mk-team' : undefined} {...(scene.viewer === 'team' ? { inert: '' } : {})}>
        <OpenWhen.Provider value={openWhen}>
          <EditorV2 ws={workspaceFor(scene)} />
        </OpenWhen.Provider>
      </div>
      {sheet !== 'closed' && (
        <WhenSheet scene={scene} onClose={closeAll} onAskReason={askReason} cancelledNow={cancelledNow} savedNote={savedNote} />
      )}
      {sheet === 'reason' && (
        <ReasonSheet
          date={reasonDate}
          booked={scene.booked.includes(reasonDate)}
          failed={scene.sheet === 'reason-failed'}
          onClose={() => setSheet('when')}
          onCancel={cancelNight}
        />
      )}
    </>
  );
}
