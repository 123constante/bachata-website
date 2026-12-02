# Brief: Teacher/DJ Switch bar, review nits (look-only polish, flag switchPillAreas is already live)
Brief-version: 1
Branch: claude/switch-pill-areas-nits
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 4 files, 150 lines max

## Goal
Owner "Fix in one small PR" 2026-12-02. Clean the nits from reviews docs/review/2757-r1.md (read it first, on branch claude/review-2757-r1) and docs/review/2755-r1.md (branch claude/review-2755-r1). No new behaviour. Flag-off (`switchPillAreas` or `switchSheetV2` off) must stay byte-identical to today.

## What to change
1. src/modules/areas/shared/AreaFrame.tsx (bar branch only):
   - `ArrowUpRight` strokeWidth 2 -> 2.5 (mockup value).
   - the Suspense fallback span for the pill gets `display: 'inline-block'` so the role word does not jump when the pill loads.
   - desktop only: centre the bar's inner content to the same max width the page body uses (read how the body below sets its width, mirror it; do not change mobile).
2. src/components/account/profiles/SwitchPill.tsx: update the stale comment near line 20 (it still says organiser-only; Teacher and DJ are supported). Comment only, no code change.
3. Tests (red first where they test behaviour):
   - src/modules/areas/__tests__/areaBar.test.tsx: add rows for the title block (h1 28px/800), the calendar link size (min 44x44), RoleAreaPage and RoleProfilePage each passing the role (teacher and dj), and the bar with no `back` prop (no back link, bar still shown).
   - src/components/account/profiles/__tests__/switchPillAreas.test.tsx: add the 3 rows from the 2755 review: dancer area + switchPillAreas on = no role pill; organiser with switchPillV2 off + switchPillAreas on = no pill; failed teacher photo falls back to the initial letter.

Must hold: no new queries or writes; no raw non-ASCII punctuation in JSX (entities); explicit px sizes.

## Do NOT touch
Any file not listed. Not ProfileSwitcher*.tsx, SwitchSheetV2.tsx, featureFlags.ts, R4Shell.tsx, supabase/**, workflows, scripts/**, .env*.

## Cloud worker
Run `npx vitest run src/modules/areas src/components/account`, `npm run typecheck`, `npm run check:mojibake` in your sandbox; not on the owner's machine.

## Done when
One push and a PR (open it yourself). PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:; flag-on walk is done by the reviewer on the Dell). Tests green. Last commit subject ends with the [worker-done ...] marker.
