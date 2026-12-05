# build-nav-v3-offsets handover
Done: all 11 listed files now read `var(--app-header-h,60px)` (flag off = 60px, fallback unchanged). Extra file: `fixedLayers.test.tsx` asserted the old BottomNav class, updated. New test `navV3Offsets.test.tsx` (12 cases). No other 60px offsets found beyond the list (FocusHeader exempt).
N2 (duplicate test ids with navV3 on): not fixed, per brief (CSS hides them; no one-line fix).
Not verified: flag-on walk (Dell, orchestrator), browser walk of pages at 390x844.
