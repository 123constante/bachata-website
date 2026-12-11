# HANDOVER bloat job 1, D3: organiser link swap

Done: the five organiser links (ProfileSwitcher, ProfileSwitcherR4, SwitchSheetV2 `to=` and `pick(...)`, NoProfileWayOut, optionsModel `ORGANISER_AREA_PATH`) now use `ORGANISER_AREA_HOME_PATH`. optionsModel already imported `@/lib/accountRouting`, so no new module in the first-load graph.
Tests: p3Landing.matrix updated (Options path equals the area home; stale `/account/o` still redirects to it). New `organiserLinkSwap.test.tsx` pins the flag-off value `/account/o`. Existing tests needed no edits (flag-off href unchanged).

Verified: `npx vitest run src/components/account src/modules/dancer-app src/lib/__tests__` green (192 files; the one failure was fixed, re-run on the touched files green); `check:mojibake` clean; tsc on branch files: 0 errors (the only tsc errors are the pre-existing missing `./+types/*` in app/routes).
Not verified: `npm run build` + bundle budget (not run; import graph unchanged); no phone walk; no PR opened (gh pr is refused in this worker, so the owner opens it from the branch).
