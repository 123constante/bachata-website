Brief-version: 2
Branch: feat/organiser-look
Size: 14 files, 3500 lines

# Organiser one look, job 3 of 3: you, account, page, switch, onboarding, handover, help, get paid; open the PR

The owner approved the drawing in `prototype/venue-find/` ("build this", 2026-12-25). The drawn files ARE the
app: move each into its real path. Never rewrite a drawn screen and never build from the screenshots.
Jobs 1 and 2 are done on this branch.

## Read first
- `docs/handover/organiser-one-look-job1.md` and `-job2.md`: where the styles live, what is left.
- `prototype/venue-find/vite.config.ts`: `SWAPS` maps each drawn file to the real file it replaces.
- `prototype/venue-find/spec/page/`: one PNG and one JSON per case. Open only the case you are porting.
- `fake.ts`, `batch2.tsx`, `look.tsx`, `main.tsx`, `Fixture.tsx`, `clock.ts` are mockup-only. Never move them into `src/`.

## What main lacks
- extends: the You, account and help screens use the drawn layout -- src/modules/organiser/p3/you/YouScreen.tsx
- extends: the page, add page and switch screens use the drawn layout -- src/modules/organiser/page/index.tsx
- extends: the onboarding, handover and get paid screens use the drawn layout -- src/modules/organiser/home/onboarding/OnboardingView.tsx
- extends: the Team line in You counts door helpers, as Team does -- src/modules/organiser/p3/you/YouScreen.tsx

## What to build
1. Port the screens in `## Files`, one commit per group (you + account + help, page + add page + switch,
   onboarding + handover, get paid). Keep real behaviour, data calls and test ids. Keep the drawn lines as they
   are: only fix import paths. A script refuses the PR if a `*Screen*.tsx` file rewrites its drawn file (at most
   2% of drawn lines changed, 15% added).
2. Replace mockup-only values in a drawn file with the real data main uses, as jobs 1 and 2 did.
3. Styles stay in `p3/theme/oneLook.css` and `week.css`. No `!important`. Do not add weight to rules to win ties.
4. The Team line in You is already drawn in `YouScreen.tsx` (door helpers counted, no count while loading or
   failed). Keep it, with a test.
5. Owner accepted as built, do not change: Account contact card, faded "Leave this page", Switch page as live,
   Get paid words, top bar.
6. Do not touch raffle screens, public pages or admin screens.
7. After the screens: delete `prototype/venue-find/spec/` only. Keep every drawn file.
8. Fix CI `perf-budget` > Lazy-only route CSS. Job 2 report: this branch adds `NightBody`, `media`,
   `sessionSheet`, `venueAdd`, `week` to the lazy-only list and leaves `p3` a stale allow-list entry. Also check
   first-load budgets (Home now imports `NightTimeline` from `new/SheetSession`). The local run differs from CI:
   read the CI log on your PR and fix until green. Raising a budget or allow-listing needs a one-line reason.
9. Then open ONE PR from `feat/organiser-look` to `main`. Wait for CI. Fix every red that `main` does not also
   have. Do not merge or deploy.
10. Write `docs/handover/organiser-one-look-job3.md` (done, changed on purpose, not done, checks, PR number).

## Rules
- Always light, also with the phone set to dark. Dark main button, no orange filled button. Orange words stay.
  Red text for Cancel and Delete.
- Typed input is never lost on an error, Close or Back.
- Nothing spills sideways at 320 wide.
- Save code and request payloads stay the same. Run the tests for every save you move, before and after.
- Before the last push: type-check (`tsconfig.app.json`), lint, unit tests, `vite build`, knip.
  `p3Theme.contrast.test.ts` must pass.

## What can go wrong with a save (test each one)
- Account contact, page edit, add page, handover, onboarding: a failed save keeps the typed text and shows the
  error; a second tap while saving does not save twice.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: AuthGuard still sends the person to sign-in.
- No signal: the one standard error design; typed input stays in the box.
- Reload or Back: same place as today.
- Second save: save code unchanged.
- Account type: every role sees and can do the same as today.
- Off or not loaded: loading and switched-off states show what main shows, in the new style.

## Prototype checklist
- [ ] You, account and help as drawn
- [ ] Page, add page and switch (and the switch pill) as drawn
- [ ] Onboarding and handover as drawn
- [ ] Get paid as drawn

End your report with a tap table (button | destination | prototype/OLD). Any OLD row means not done.

## Files
- src/modules/organiser/p3/you/YouScreen.tsx
- src/modules/organiser/p3/you/AddPageScreen.tsx
- src/modules/organiser/p3/shell/youTickets.tsx
- src/modules/organiser/more/index.tsx
- src/modules/organiser/more/help/index.tsx
- src/modules/organiser/page/index.tsx
- src/modules/organiser/switch/index.tsx
- src/components/account/profiles/SwitchPill.tsx
- src/modules/organiser/home/onboarding/OnboardingView.tsx
- src/modules/organiser/home/onboarding/SignOutLine.tsx
- src/modules/organiser/flows/handover/ToWhom.tsx
- src/modules/organiser/flows/handover/Confirm.tsx
- src/modules/organiser/p3/tickets/GetPaid.tsx
- scripts/check-lazy-route-css.mjs
