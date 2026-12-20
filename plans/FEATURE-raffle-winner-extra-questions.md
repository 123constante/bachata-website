> Owner: "Can we make them answer more questions" -> picked: dancing since / level, styles, partner, bio, "All skippable", placed "After the 6, before the QR".

# FEATURE raffle-winner-extra-questions: 4 skippable profile steps in the raffle winner journey
Goal: richer winner profiles. No tickets-per-week effect is claimed; watch winner drop-off (link opened -> night locked) before and after.

## Facts found in code and prod (not guessed)
- Steps run in `ProfileSteps.tsx`; it shows ONLY missing fields, saves each step alone with `save_my_dancer_profile_v2`, then `onDone`. Field list: `profileFields.ts` (6 names, `PROFILE_STEP_ORDER`).
- `RaffleWin.tsx:162-169` (`onLockTap`): reads `my_dancer_edit_v1`, computes missing, 0 missing -> "honest" tick screen, else steps. `RaffleWin.tsx:209`: if the server lock RPC refuses with `profile`, steps reopen with the server's `missing` list.
- Save RPC already accepts `dance_started_year`, `favorite_styles`, `looking_for_partner` (+ partner keys), `bio`. No migration, no schema change.
- Prod (counts only): 97 winners with an account; only ~3 match a dancer profile (join may undercount); bio 0, years 1, styles 0, partner-answered 3. So nearly every winner sees all 10 steps. Wins: 192 contacted / 90 opened / 15 locked / 2 attended.
- Header says "Step n of N" with N = steps shown, so N becomes up to 10. Existing intro line: "We need a few details before we can give you your QR."
- Reusable parts: years bands (`dancer-app/api/nextStep.ts`), styles list (`components/profile/dancerConstants.ts`), partner + bio steps in dancer onboarding v3 (`stepsV3.tsx`). To confirm in build: exact max bio length.

## Journeys
1. New winner (no profile): link -> pick night -> all 10 steps -> honest tick -> QR.
2. Winner with 6 core fields done: link -> pick -> only the extras missing -> honest -> QR.
3. Winner with everything: no steps, straight to honest tick (unchanged).
4. Returns later (back button / reopen link mid-flow): saved steps are not asked again.
5. Skips all 4 extras: QR arrives; profile unchanged.
6. Server refuses lock with `profile` missing: only core fields reopen; extras never forced.
7. Abandons mid-steps (closes tab): saved steps stay saved; link still works.
8. Save error on a step: message, typed answer kept, retry.
9. Logged-out / link expired / night full / already locked: unchanged (before these steps).
10. Admin / organiser: no screen change; sees richer profile data only.

## Grid (screens x situations)
Struck: "past, cancelled": n/a for all rows, these steps never show for a past or cancelled night (the pick screen gates it). "no access": n/a for all rows, the link gate runs before any step.
| Screen | empty | one | many (>100) | loading | error | slow phone |
|---|---|---|---|---|---|---|
| Dancing since | mocked | mocked | n/a: 5 fixed bands | mocked | mocked | mocked |
| Styles | mocked | mocked | mocked (long list scrolls, Skip stays visible) | mocked | mocked | mocked |
| Partner | mocked | mocked | n/a: yes/no choice | mocked | mocked | mocked |
| Bio | mocked | mocked | mocked (max length reached) | mocked | mocked | mocked |
| Progress "Step n of N" | mocked (N=6) | mocked (N=4) | mocked (N=10) | n/a: no data | n/a: no data | mocked |

## Silent decisions (my default)
- Order: 6 core, then dancing since, styles, partner, bio. Skip on each of the 4; Continue stays disabled until a choice on core steps only.
- Skip saves nothing and moves on. Nothing is remembered: a later lock tap on another night asks again.
- The 4 extras are never "required"; the server refusal list never includes them.
- Years: same 5 bands as dancer onboarding. Styles: same list as the profile page, none picked = skip. Partner: Yes / No / Skip (Skip leaves null). Bio: same max length as the profile, empty = skip.
- Intro line on step 1 only, wording unchanged. Skip label: "Skip".
- Error text unchanged: "Could not save. Please try again."
- Back goes one step back, answers kept; Back on step 1 goes to pick.
- A value already on the profile shows pre-filled, not blank.
- No switch (not money or sign-in). Undo = revert the PR.
- Log answered vs skipped per step (no personal data) so drop-off can be read.

## Done criteria
1. A winner with no profile sees "Step 1 of 10" through "Step 10 of 10", then the tick screen.
2. A winner with all 6 core fields and no extras sees 4 steps, not 10.
3. Each extra has a Skip; skipping all 4 still reaches the QR.
4. An answered extra is saved to the profile and shows pre-filled if the step reopens.
5. A save error shows the message and keeps what was typed or picked, on every step.
6. Back keeps answers; no step is asked twice in one run.
7. A server `profile` refusal reopens only core fields, never the extras.
8. A winner with a full profile still goes straight to the tick screen.
9. The live screens match the frozen mockup at 390x844.
10. Winner drop-off (opened -> locked) is read before and after; not worse beyond noise.

## Self-check (added)
- Main risk: 90 of 192 contacted winners open the link; 10 steps may lose some. Fallback: move the 4 after the QR (owner's other option).
- Winners mid-flow at deploy time see more steps on next load; saves are per step, so nothing is lost.
- Stored-data choice, flagged: writes years, styles, partner, bio to real dancer profiles. Owner answered 2026-12-20 (all skippable).

## Critique 2026-12-20: owner picked PRO (verified findings)
- Extras stay OUT of `ProfileField`/`PROFILE_STEP_ORDER`/`missingProfileFields`: separate `EXTRA_STEPS` list appended inside `ProfileSteps` (else `orderMissing` drops them or `miss.length === 0` never skips).
- `RaffleWin.tsx:182-184` changes: extras shown once per visit even when the 6 core are done; `isNew` still compares core only; server `profile` refusal stays core-only.
- No import from `@/modules/dancer-app` (isolation check); copy years/partner/bio logic into `raffle-win/profile/`; `dancerConstants.ts` is importable.
- Tests: new-account, core-done, refusal paths. Log answered vs skipped per step. Read opened->locked before and after (15 of 90 today).

## Change 2026-12-20 (owner click): placement moved AFTER LOCK, before the QR
- The 4 extras run after "lock" succeeds and before the share/QR screen, as their own run, "Step n of 4". They cannot cost a lock (prod: 15 locks from 90 opens).
- Any extra already answered on the profile is skipped. If all four are answered, the run is skipped.
- Needs: readProfile loads years, styles, partner and bio. The run is added in RaffleWin.tsx after the lock success (kind 'qr') and before step 'share'.
- Still to check at build: saving partner "No" alone leaves partner details alone; the lock itself is not blocked by an extras save error.
- Mockup v3 shows the new placement. Core steps stay "Step n of 6".

## Critique 2 2026-12-20 (opus critic, verdict KEEP with 2 verified fixes)
- Partner: the profile read returns looking_for_partner as COALESCE(...,false) (migration 20261202004008 l.217, l.302), so "No" looks like "never answered". Count partner as answered only when true.
- The answered/skipped log goes nowhere: trackAnalyticsEvent only pushes to window.dataLayer and no page sets one up. Drop the log; measure instead by counting filled extra columns for winners who locked after the deploy.
- Build shape: separate ExtraSteps.tsx with its own extrasFrom(row); do not widen ProfileValues/initialFrom. After 'qr', re-read the profile; if the read fails go straight to share. Every path out ends at setStep('share'). Extra test: failed profile read.
- Done criteria 1, 2 and 7 and the old "RaffleWin.tsx:182-184" note describe the superseded "Step n of 10" placement: replaced by the after-lock run above.
