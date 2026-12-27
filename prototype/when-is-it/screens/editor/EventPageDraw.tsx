// MOCKUP ONLY. The real organiser edit screen (EditorV2: EventShell, EveryBody, NightBody, NightHub, DatesSheet,
// AddDateForm) on made-up data from workspace.ts. The "When is it?" sheet and the reason sheet sit on top.
// DatesSheet is swapped for ./DatesSheet.tsx, so the real "Add a date" chip opens the drawn sheet.
// "When is it?" is drawn in WhenSheet.tsx (no real part exists yet); the cancel step is the app's own sheet (CancelReason.tsx).
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EditorV2 } from '@/modules/organiser/p3/v2/EditorV2';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import { OpenWhen } from './DatesSheet';
import { workspaceFor } from './workspace';
import { WhenSheet, type CancelAsk, type Cancelled, type SheetSave } from './WhenSheet';
import { CancelReason } from './CancelReason';
import type { Scene } from './data';

const SOLD_PER_BOOKED_NIGHT = 3; // the same made-up number workspace.ts gives a booked date

export function EventPageDraw({ scene }: { scene: Scene }) {
  // A team member never gets the sheet; every other scene opens the sheet its state names.
  const [open, setOpen] = useState(scene.viewer !== 'team' && scene.sheet !== 'closed');
  const atStart = scene.sheet === 'reason' || scene.sheet === 'reason-failed';
  // The cancel sheet sits on top of "When is it?", which stays mounted, so unsaved choices survive Keep it / Back.
  const [ask, setAsk] = useState<CancelAsk | null>(atStart && scene.reasonDate ? { dates: [scene.reasonDate] } : null);
  // What the page shows: the scene, then whatever a Save in this visit changed.
  const [shown, setShown] = useState(scene);
  const [cancelled, setCancelled] = useState<Cancelled[]>(scene.cancelled);

  const closeDates = useRef<(() => void) | null>(null);
  const closeAll = () => { setOpen(false); setAsk(null); closeDates.current?.(); closeDates.current = null; };
  // A good save closes the sheet at once and the page behind shows the new dates.
  const saved = (s: SheetSave) => {
    setShown((c) => ({ ...c, sheet: 'closed', switchTo: undefined, unusual: undefined, answer: s.ans, wd: s.wd, nths: s.nths, skipped: s.off, coming: s.dates }));
    closeAll();
  };
  const cancelNights = (reason: string) => {
    if (!ask) return;
    setCancelled((c) => [...c, ...ask.dates.map((date) => ({ date, reason }))]);
    setAsk(null);
    ask.finish?.();
  };

  // Scenes that start closed sit on the real "Every <day>" tab, where the "Add a date" chip is the way to the sheet.
  // The restore scene stays on the night tab: the real page has its own "Put ... back on" button there.
  const [, setParams] = useSearchParams();
  useEffect(() => {
    const every = scene.sheet === 'closed' && scene.id !== 'cancelled-night-restore';
    setParams(every ? { tab: 'every' } : {}, { replace: true });
  }, [scene.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const openWhen = (close: () => void) => {
    if (scene.viewer === 'team') { close(); return; }
    closeDates.current = close;
    setOpen(true);
  };

  return (
    <>
      {/* A team member reads the page but cannot change dates: the real page is shown, not tappable. */}
      {scene.viewer === 'team' && <p className="mk-team-why">Only the organiser can change dates</p> /* NEW COPY: owner pick needed */}
      <div className={scene.viewer === 'team' ? 'mk-team' : undefined} {...(scene.viewer === 'team' ? { inert: '' } : {})}>
        <OpenWhen.Provider value={openWhen}>
          <EditorV2 ws={workspaceFor({ ...shown, cancelled })} />
        </OpenWhen.Provider>
      </div>
      {open && (
        <WhenSheet scene={shown} onClose={closeAll} onSaved={saved} onAskCancel={setAsk} cancelled={cancelled}
          onPutBack={(d) => setCancelled((c) => c.filter((x) => x.date !== d))} />
      )}
      {open && ask && (
        <CancelReason
          key={ask.dates.join()}
          dates={ask.dates}
          sold={ask.dates.filter((d) => scene.booked.includes(d)).length * SOLD_PER_BOOKED_NIGHT}
          savesToo={!!ask.finish}
          failed={scene.sheet === 'reason-failed' && ask.dates[0] === scene.reasonDate}
          onClose={() => setAsk(null)}
          onCancel={cancelNights}
        />
      )}
    </>
  );
}
