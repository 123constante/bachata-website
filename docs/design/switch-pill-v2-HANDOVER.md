# switch-pill-v2 handover

## Fix round (review nits, PR #2751)
- Colour (owner decision 2026-12-02): pill fill #b85a14 (white text 4.65:1), initial circle #8f4510. Was #e2792a (3.0:1).
- New bar only when switchPillV2, switchSheetV2 and dashboardSwitchR4 are ALL on; otherwise today's header.
- Pill only in the R4 header: `pill` prop on ProfileSwitcher and SwitchSheetV2 (default false). OrganiserShell top bar and every other trigger are unchanged (now true).
- Dead photo link: onError falls back to the initial circle (reset when the url changes).
- Tests extended: independent flag rows, no-`pill` path, exact sizes, focus return, onError.
- Checks on base e8e24bc plus this round: vitest profiles + organiser 501 files green; tsc 0 errors; check:mojibake clean. Not verified: 390x844 browser walk, Vercel preview, pre-ship.

Done: flag `switchPillV2` (off), SwitchPill trigger, R4Header flag-on bar, 10 tests. No file added beyond the list except this handover and the INVENTORY.
tsc run on the build commit: 0 errors. vitest profiles + organiser green. check:mojibake clean.
Not done: PR NOT opened (`gh api` is forbidden for this worker; auto mode denied it). Open it from branch claude/switch-pill-v2 with the body below.
Not verified: 390x844 browser walk, Vercel preview, other CI steps, prod data shapes. 

## PR body
## Verified on real data
- Shapes surveyed: no DB read; table test over photo / no photo / dancer+organiser / long name / loading / failed, flag on/off.
- Checks run: vitest profiles (194) and organiser (15931) pass; tsc 0 errors; check:mojibake clean.
- NOT verified: prod data shapes; Vercel preview; pre-ship.
## Phone QA
- Sizes checked: 390x844 target only; no browser walk done.
- Walked: nothing in a browser; DOM-level tests only.
- Not verified: 390x844 visual look; OrganiserShell top bar; pill needs switchSheetV2 on too.
