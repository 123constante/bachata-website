# Event page round 2, job 6 (LAST, small): fix the review blocker and 3 visible differences on PR #3486 (look change, no switch)

Brief-version: 2
Branch: claude/event-going-r2
Fix-of: #3486
Size: 5 files, ~80 lines (one screen, cannot be split)
Model: opus
Base: the branch head ea4625945 (merge origin/main if it moved)
Design: docs/design/event-going-r2/mockup.md on branch brief/event-going-r2 (frozen)

Review of job 5 FAILED once on the points below (I checked A1 in the code). This is the last round: do exactly this list, nothing wider. Rules of earlier briefs apply (fetch origin brief/event-going-r2, show docs/briefs/event-going-r2/brief.md). Never run `gh api`. Never edit the screen-check comparer. Push after each fix with [skip preview] only if no .tsx/.css changed.

## Inventory first
Extend INVENTORY.md (not committed): every field, state and option touched below from the admin app, the current Website and the public page, file:line cited, GAPs listed. End the job with a coverage count (cases matched of 30).

## Fix
1. BLOCKER. `src/modules/event-page/bento/blocks/RsvpBlock.tsx` ~149: `viewer.kind !== 'unfinished'` shows the no-profile pop-up ("Your account has no dancer profile yet") to a FINISHED viewer after a server `profile_incomplete` refusal (`src/modules/going/goingState.ts` ~250 folds it into `profile_unfinished`, but `whosGoingBox` is called with the raw viewer). Fix: no-profile branch only when `viewer.kind === 'no_profile'`; else `viewer.kind === 'unfinished' ? unfinishedText(viewer.missing) : (view.words ?? GOING_COPY.unfinishedGeneral)` (use the real existing copy constant names; check them). Add a test: finished viewer + profile_incomplete error shows the general words and "Finish your profile" style button, not the no-profile words. Run the new test against the unfixed code first.
2. Cancelled night: the "Dance level at the Social" heading must show as in the spec (`BentoPage.tsx` ~178 `LevelSlot` cancelled branch returns only the badge; the h2 lives in `LevelRatingPrompt.tsx` ~240). Render the same heading above the cancelled badge. `--case cancelled` heading line matches.
3. Loading: no TICKETS bar while loading (`BentoPage.tsx` showBar: add `&& !isLoading`, check the real variable name). `--case loading` matches.
4. ended-went / tapped-going: look at the Who went box (scroll, full-page crop; the runner PNG shows only the top 844px, so crop your own shot). If the built face shows a letter "Y" where the spec face is an empty photo placeholder, match the spec; if it is a matcher artifact, say so in the handover with the proof.
5. Write screen-check exceptions (with reasons, in scripts/screen-check.event-r2.cases.mjs) for: `*-tapped` pop-ups 6.8px higher / buttons lower (Inter wrap, part of the Inter exception); Sign in / Create account background tone (dark ground, same to the eye) ; unfinished / no-profile old site-wide "Finish your profile" banner from AppChrome and share x 331 vs 340 (stand-in, on every live page); `unfinished-tapped` words (follow the really missing fields); saving / save-failed / load-failed 3-4px width (Inter); load-failed 44px (owner accepted); sold-out "Tickets elsewhere" strip 3-6 colour levels and line height 19.5 vs 18.2; tapped-going "You're going" 2.6px (Inter); cancelled and no-names-now old CANCELLED / PAUSED banners (existing page behaviour kept on purpose: it is information the mockup does not show; list in handover as a visible difference for the release line).
6. Share tap target: if one change of `z-10` to `z-20` on the breadcrumb row in `GlobalLayout` fixes the covered 10px, do it and walk 3 other GlobalLayout pages at 390 to prove nothing else moved; otherwise leave it and say so.
7. Final: full screen-check run, then `npx knip`, `npm run lint`, `npm run typecheck`, `npm run test:unit`. Fill the PR #3486 body from docs/handover/event-going-r2-pr-body.md (both required sections).

## Done
Handover and pr-body updated; delete docs/handover/event-going-r2.md only if nothing is left. Head commit subject ends `[worker-done <ticket>]`.

## What main lacks
- changes: round 2 event page review fixes -- grep: unfinishedText(viewer.missing)

## Files
src/modules/event-page/bento/blocks/RsvpBlock.tsx
src/modules/event-page/bento/BentoPage.tsx
scripts/screen-check.event-r2.cases.mjs
docs/handover/event-going-r2-pr-body.md
docs/handover/event-going-r2.md
