# switch-pill-v2 handover

Done: flag `switchPillV2` (off), SwitchPill trigger, R4Header flag-on bar, 10 tests. No file added beyond the list except this handover and the INVENTORY.
tsc run on the build commit: 0 errors. vitest profiles + organiser green. check:mojibake clean.
Not done: PR NOT opened (`gh api` is forbidden for this worker; auto mode denied it). Open it from branch claude/switch-pill-v2 with the body below.
Not verified: 390x844 browser walk, Vercel preview, other CI steps, prod data shapes. OrganiserShell.tsx top bar unchanged. Pill shows only when switchSheetV2 is also on.

## PR body
## Verified on real data
- Shapes surveyed: no DB read; table test over photo / no photo / dancer+organiser / long name / loading / failed, flag on/off.
- Checks run: vitest profiles (194) and organiser (15931) pass; tsc 0 errors; check:mojibake clean.
- NOT verified: prod data shapes; Vercel preview; pre-ship.
## Phone QA
- Sizes checked: 390x844 target only; no browser walk done.
- Walked: nothing in a browser; DOM-level tests only.
- Not verified: 390x844 visual look; OrganiserShell top bar; pill needs switchSheetV2 on too.
