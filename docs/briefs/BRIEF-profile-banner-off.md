# BRIEF: hide the site-wide "Finish your profile" banner behind a switch

Brief-version: 2

Repo: Website. Branch: claude/profile-banner-off. One PR. New switch `profileBannerOff`, OFF by default.
Size: 3 files, 120 lines max.
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/profile-banner-off && git show FETCH_HEAD:docs/briefs/BRIEF-profile-banner-off.md`.

## Files
- src/lib/featureFlags.ts
- src/components/profile/ProfileCompletionChrome.tsx
- src/components/profile/__tests__/ProfileCompletionChrome.test.tsx

## What main lacks
- Main has no switch to turn the site-wide profile banner off; it only hides it on a fixed path list (BANNER_HIDDEN_ON in src/lib/profileCompletion.ts, e.g. #1094 for /ambassador). Not a duplicate of #1093/#1094: those hide it on one route, this hides it everywhere behind a switch. -- grep: `profileBannerOff` is absent from src.
## Context
Owner decision 2026-12-02 (clicks): the site-wide reminder banner "Finish your profile / Add your photo to rate parties" must go. It draws on every public page for any signed-in person with an incomplete profile (prod: 33 of 91 signed-in profiles), including over the raffle entry sheet. Dismiss lasts one page view only. The profile is already asked for at the moment it matters: rating a party (ratingGate, src/lib/profileCompletion.ts) and "I'm going" (src/modules/going/goingState.ts blocks it with a Finish-your-profile link, owner rule, do NOT change it), plus the dancer home card and the post-sign-in hop to /finish-profile.
Grep proof: `profile-completion-banner` is drawn only in ProfileCompletionChrome.tsx.

## Change
1. src/lib/featureFlags.ts: add `profileBannerOff: import.meta.env.VITE_ENABLE_PROFILE_BANNER_OFF === 'true'` next to raffleWinCopyV2, with a one-line comment (owner decision 2026-12-02; OFF = today's banner unchanged).
2. ProfileCompletionChrome.tsx: when `flags.profileBannerOff` is true, render NOTHING for the banner (return null where the banner would draw, after `model` is computed). Every hook, the `onGate` effect (profile gate for the rating card) and the post-sign-in redirect effect (finishProfileHref hop) MUST still run exactly as today: do not return early before them, do not delete bannerModel or BANNER_HIDDEN_ON (a later PR removes dead code after the switch has proven).
3. Do NOT touch: goingState.ts, LevelRatingPrompt, DancerHome, FinishProfile, any other file.

## Tests (new ones must fail on unfixed code first)
In ProfileCompletionChrome.test.tsx (follow its existing mocks):
- switch ON + incomplete profile on a normal page (e.g. /raffles): no `profile-completion-banner`.
- switch ON: `onGate` still called with the incomplete gate value.
- switch ON: the armed post-login redirect to /finish-profile still happens.
- switch OFF: banner shows exactly as today (existing tests stay green unchanged).
Run: the file above, src/lib/__tests__/profileCompletion*.test.ts, src/pages/__tests__/FinishProfileToRating.test.tsx, LevelRatingGate.test.tsx.

## Rules
HTML entities in JSX, not raw unicode punctuation. Source files over 2 KB via scripts/safe-edit.py / safe-write.py. Run the CI steps that apply (test:unit for these files, lint, pre-ship). Tests-and-flag-only change: no Phone QA section needed if no .tsx/.css UI path counts as UI; if the PR checker requires it, say "banner drawing hidden only behind an off switch; layout not changed". Handover doc as the dispatch ticket names.
