Branch: claude/build-nav-v3-offsets
Size: 11 files, ~40 lines (one-line edits, size-ok)
Brief-version: 2
Model: sonnet

# Point the last 60px header assumptions at --app-header-h (flag navV3 stays OFF)

PR #2870 added the flag navV3 and one CSS variable `--app-header-h`. It is unset (60px fallback) with the flag off, and 114px on phones with the flag on. Some places still say 60px and would sit under the taller header when the flag is on. Each edit below swaps `60px` for `var(--app-header-h,60px)`. With the flag OFF every value must resolve to exactly what it is today, so the site must not change at all. No new behaviour, no new file, no migration. Read `docs/briefs/build-nav-v3-handover.md` and `docs/review/2870-r1.md` on branch `claude/review-2870-r1` for background.

## What main lacks
Each grep must be empty after your change, except the exempt lines.
- `sticky top-[60px]` in `src/modules/event-page/bento/BentoPage.tsx` lines ~764 and ~779 (two bars) -> `sticky top-[var(--app-header-h,60px)]`. -- grep: top-[60px]
- `src/components/BottomNav.tsx:56` `sticky top-[60px]` -> same swap. (Its 46px row then sits under the 114px header; the `106px` and `46px` comments in index.css stay as comments.) -- grep: 100s?vh - 60px
- `src/components/profile/ProfileEntryRouter.tsx:135` `sticky top-[60px]` -> same swap. -- grep: top-[60px]
- `src/components/seo/classes/ClassesTwoDoors.tsx:172` `sticky top-[60px]` and its `scroll-mt-[60px]` -> `top-[var(--app-header-h,60px)]` and `scroll-mt-[var(--app-header-h,60px)]`. -- grep: top-[60px]
- `src/components/search/HeaderSearch.tsx:293,297` `top-[60px]` (two places) -> `top-[var(--app-header-h,60px)]`. -- grep: top-[60px]
- `src/pages/FestivalDetail.tsx:~2921` `sticky top-[60px] z-30 w-full` -> `sticky top-[var(--app-header-h,60px)] z-30 w-full`. File is huge: use `scripts/safe-edit.py`, grep then edit a slice. -- grep: top-[60px]
- `src/pages/Venues.tsx:~273` `fixed left-0 right-0 top-[60px]` -> `top-[var(--app-header-h,60px)]`. -- grep: top-[60px]
- `src/pages/Organisers.tsx:~419` `calc(100vh - 60px)` -> `calc(100vh - var(--app-header-h, 60px))`. -- grep: 100s?vh - 60px
- `src/index.css` lines ~1361, 1362, 1380, 1381, 1441, 1442: every `calc(100vh - 60px ...)` / `calc(100svh - 60px ...)` -> `calc(100vh - var(--app-header-h, 60px) ...)` (keep the env(safe-area-inset-bottom) parts as they are). -- grep: 100s?vh - 60px
- `src/components/layout/GlobalLayout.tsx` ~line 272: the decorative fixed background layer has `top-[101px]` (no hero) and `top-[181px]` (hero): change to `top-[calc(var(--app-header-h,60px)+41px)]` and `top-[calc(var(--app-header-h,60px)+121px)]`. -- grep: top-[101px]
- `src/components/raffles/RaffleRedesignA.css:84` `.rd-pick{margin-top:8px;scroll-margin-top:118px}` -> `scroll-margin-top:calc(var(--app-header-h,60px) + 58px)`. -- grep: scroll-margin-top:118px
- Exempt, do not touch: `src/components/layout/FocusHeader.tsx` (its own 60px header, NavV3Bar is not mounted there), shadows and sizes that merely contain the characters "60px" (box-shadow, `.sym` height, `.reel` height, etc.), the calendar files named in CLAUDE.md "Density exclusions". -- grep: src/components/layout/FocusHeader.tsx
- Before editing, run `grep -rn "60px" src --include=*.tsx --include=*.css` once and judge every hit that sits on a fixed, sticky, `top-`, `calc(100vh`, `scroll-mt` or `scroll-margin` property. If you find one NOT in this list, add it (still one-line edits) and list it in the PR body. -- grep: 60px

## Situations (each needs a check; a small table-driven test file `src/components/__tests__/navV3Offsets.test.tsx` that reads the source files and asserts none of the listed properties still contains a bare `60px` is enough)
- Flag OFF: every value resolves to today's number (fallback 60px). Existing tests for these files stay green.
- Flag ON at 390x844: `/event/<id>`, `/festival/<id>`, `/venues`, `/organisers`, `/`, a classes page, an account page: nothing hidden under the 114px header, sticky bars pin below it. (The orchestrator walks this on the Dell; you walk what you can on the dev server and say so.)
- md and up: `--app-header-h` is unset, so everything is 60px as today.

## Also (review nit N2, only if it is under 15 lines)
With navV3 on, the hidden computer nav still renders `header-menu-button`, `header-search-phone` and the account/sign-in test ids, so each id appears twice. If a one-line fix exists (render the computer-only buttons only when `!flags.navV3` below `md` is NOT possible because CSS hides them), do NOT fix it; just say so in the handover.

## Files
BentoPage.tsx, BottomNav.tsx, ProfileEntryRouter.tsx, ClassesTwoDoors.tsx, HeaderSearch.tsx, FestivalDetail.tsx, Venues.tsx, Organisers.tsx, index.css, GlobalLayout.tsx, RaffleRedesignA.css, plus the one test file.

## Rules
Explicit px or var() only; HTML entities in JSX; files over 2 KB go through `scripts/safe-edit.py`; `npm run check:mojibake` before the last push; run the existing tests for the touched files, `npx tsc --noEmit -p .`, `npm run lint` (4 red links already on main are not yours). One PR "fix(nav): point last 60px header offsets at --app-header-h (navV3 off)". PR body with the exact "Verified on real data" and "Phone QA" blocks, honest "Not verified" (flag-on Dell walk is the orchestrator's). Never merge.

## Prototype checklist
- [ ] flag OFF: no value changes (grep shows only var(--app-header-h,60px) forms, fallback 60px)
- [ ] every property in the list above now reads the variable
- [ ] no other file touched, FocusHeader and calendar files untouched
