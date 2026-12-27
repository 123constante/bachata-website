# BRIEF: put /raffles back to the dark look

Brief-version: 2
Size: 4 files, 230 lines

Owner asked on 2026-12-27 to roll /raffles back to how it looked before website#3626. This is a roll back, not a new design: no mockup.

## What to build
Branch from origin/main. Then:

1. Run: `git checkout 2155e0c96^ -- src/components/raffles/RaffleRedesignA.tsx src/components/raffles/RaffleNightCarousel.tsx src/components/raffles/RaffleWinnersWall.tsx`
2. Keep the one feature #3626 added to this page (the unreachable-number warning) by applying the patch below to RaffleRedesignA.tsx.
3. In `src/components/raffles/__tests__/RaffleWinnersOneList.test.tsx`, change the expected text `Won a free night` to `won a free entry`.

Do not touch any other file. The event page raffle box, festival box, entry dialog, raffleTimeline.css and the data hooks stay as they are.

```diff
diff --git a/src/components/raffles/RaffleRedesignA.tsx b/src/components/raffles/RaffleRedesignA.tsx
index 576d80441..30cb839d1 100644
--- a/src/components/raffles/RaffleRedesignA.tsx
+++ b/src/components/raffles/RaffleRedesignA.tsx
@@ -10,6 +10,7 @@
 import { useCallback, useEffect, useRef, useState } from 'react';
 import { Link } from 'react-router-dom';
 import { useRaffleBoard } from '@/hooks/useRaffleBoard';
+import { useRaffleUnreachable } from '@/hooks/useRaffleEventBox';
 import { openUpcomingNights, nextNightPerEvent, winnersListedCount, type RaffleWinner } from '@/lib/raffleBoard';
 import { flags } from '@/lib/featureFlags';
 import { isRafflePoolJoined, markRafflePoolJoined } from '@/lib/raffleSession';
@@ -23,6 +24,7 @@ import { RaffleWinnersWall } from './RaffleWinnersWall';
 import './RaffleRedesignA.css';
 
 const STEPS = ['Pick a night', 'Add your phone', 'Win a free entry'];
+const UNREACHABLE = 'We could not send a WhatsApp to that number, so it is not in the draw.';
 const fmtCount = (n: number): string => n.toLocaleString('en-GB');
 const reducedMotion = (): boolean =>
   typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
@@ -221,6 +223,13 @@ export const RaffleRedesignA = () => {
     return () => { vv.removeEventListener('resize', sync); vv.removeEventListener('scroll', sync); root.style.removeProperty('--rd-kb'); };
   }, [dialogOpen]);
 
+  const enterAny = () => { setDialogEventId(undefined); setDialogNight(undefined); setDialogOpen(true); };
+  // WhatsApp later said it could not reach this phone's last number: not in the draw.
+  const unreachable = useRaffleUnreachable();
+  const [toldUnreachable, setToldUnreachable] = useState(false);
+  if (unreachable && !toldUnreachable) { setToldUnreachable(true); setJoined(false); }
+  useEffect(() => { if (unreachable) joinedRef.current = false; }, [unreachable]);
+
   const poolNow = board ? board.poolCount : null;
   useEffect(() => { poolRef.current = poolNow; }, [poolNow]);
   const poolShown = board ? (board.entriesEver ?? board.poolCount) + (entryBase !== null && board.poolCount === entryBase ? 1 : 0) : null;
@@ -231,6 +240,12 @@ export const RaffleRedesignA = () => {
   return (
     <GlobalLayout breadcrumbs={buildBreadcrumbs('raffles')} showGradientBg={false}>
       <div className={`rd-root${party ? ' rd-party' : ''}`} data-testid="raffles-redesign">
+        {unreachable && !joined ? (
+          <div className="rd-wrap rd-state" role="alert" data-testid="raffle-unreachable">
+            <p>{UNREACHABLE}</p>
+            <button type="button" className="rd-bar-btn" onClick={enterAny}>Try another number</button>
+          </div>
+        ) : null}
         <header className="rd-hero">
           <div className="rd-beam rd-beam-l" aria-hidden="true" />
           <div className="rd-beam rd-beam-r" aria-hidden="true" />
```

## Six situations
- Signed out: same as before #3626, the page is public.
- No signal: the board shows its load error with Try again.
- Reload or Back: joined state comes from raffleSession, unchanged.
- Second save: entry is saved by the unchanged RaffleEntryDialog.
- Account type: same page for every account type.
- Off or not loaded: flags.rafflesPage off redirects home; loading shows the loading line.

## What main lacks
- changes: the dark hero on /raffles -- grep: EMBERS.map

## Files
- src/components/raffles/RaffleRedesignA.tsx
- src/components/raffles/RaffleNightCarousel.tsx
- src/components/raffles/RaffleWinnersWall.tsx
- src/components/raffles/__tests__/RaffleWinnersOneList.test.tsx

## Done when
- `npx tsc --noEmit -p tsconfig.app.json` clean.
- `npx vitest run src/components/raffles src/modules/event-page/bento/modals src/pages` green. The unreachable-warning test in RaffleEntryDialog.joinedMark.test.tsx must pass.
- Every CI step that applies passes; open the PR with the repo template.
