# Brief: Review screen matches its mockup (look only, behind Vite flag)
Brief-version: 2
Branch: claude/organiser-review-match
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, 60 lines

## Goal
The organiser onboarding Review screen (`ObShell screen="review"`) must look like its frozen mockup at 390x844. Look only: no copy, logic, percent formula or save change. Everything is behind a new Vite flag, OFF by default: flag off = today's screen exactly.
Measured gap today (shot-diff 1.216%, limit 0.5%): back arrow and row chevron look larger and bolder than the mockup; the row card is about 3px taller; the footer sits about 5px lower. The mockup draws the arrow as a text glyph 22px and the chevron as a text glyph 20px grey.

## What main lacks
- flag organiserReviewMatch -- grep: organiserReviewMatch

## Files
- src/lib/featureFlags.ts
- src/modules/organiser/p3/onboarding/ObShell.tsx
- src/modules/organiser/p3/onboarding/onboarding.css

## What to build
0. Write INVENTORY.md first: every state of the Review screen (blocked 1/3 left, ready, live, in review, archived, manager, no page, Show all sheet, toast) with file:line in OnboardingFlow.tsx and ObShell.tsx. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.
1. In `featureFlags.ts` add `organiserReviewMatch: import.meta.env.VITE_ENABLE_ORGANISER_REVIEW_MATCH === 'true'` beside the existing flags.
2. In `ObShell.tsx` line 51 add one attribute: `data-rm={flags.organiserReviewMatch && screen === 'review' ? 'on' : undefined}`. No other change in the tsx.
3. In `onboarding.css` add rules ONLY under `.p3-ob[data-rm="on"]` that make these values equal the mockup. Mockup CSS (exact, paste-level):
   - `.top{height:56px;display:flex;align-items:center;gap:4px;padding:0 8px}`
   - `.back{width:44px;height:44px;border-radius:50%;font-size:22px}` (text glyph "‹", colour var(--fg)). Live is an SVG 24px with stroke 2.2 (`.p3-ob-back svg`, ObShell.tsx:55). First try CSS only: shrink the svg (about 14-16px box) and its stroke-width so the visible arrow equals a 22px "‹" glyph in weight and size. Judge by shot-diff, not by eye.
   - `.pct{min-width:44px;text-align:right;font-size:14px;font-weight:700;color:var(--gold-fg)}` and `.barx{height:4px;border-radius:2px}`: already equal live; do not touch.
   - `.foot{padding:10px 16px 14px;border-top:1px solid var(--line);gap:8px}` live adds `env(safe-area-inset-bottom)`; keep that for real phones but the screenshot at 390x844 must match: find why the footer sits about 5px lower (look at row/card height first; the 3px card difference may explain part) and fix the cause under `[data-rm="on"]`.
   - `.card{border-radius:24px;border:1px solid var(--line);padding:4px 12px}`; `.row{gap:12px;min-height:48px;padding:4px;border-top:1px solid var(--line);font-size:17px}`; `.rt{gap:2px}`, `.rt span{font-size:14px;color:var(--mut)}`. Live `.p3-ob-row > svg` is 18px (page.css:13), the mockup chevron is a text "›" 20px in var(--mut). Make live chevron visually equal (size and stroke via CSS, scoped).
   - `.t{margin:4px 0 0;font-size:24px;font-weight:800;line-height:1.2;color:var(--gold-fg)}`, `.m{font-size:14px;line-height:1.4;color:var(--mut)}`, `.btn{min-height:52px;padding:0 18px;font-size:17px;font-weight:700}`, `.btn-sm{min-height:44px;font-size:14px;padding:0 14px}`.
   Only if CSS-only cannot reach the target, report it in the PR instead of changing the tsx further (owner decides).
4. Tests: one vitest test: flag OFF renders no `data-rm` on the review shell; flag ON + screen review renders `data-rm="on"`; flag ON on another screen (e.g. page name step) renders none.
5. Do NOT change percent logic (`reviewPercent`), copy, rows, or any other screen. The mockup shows 87% for the 1-left case; live already gives 87.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (plus one new test file next to the existing onboarding tests).

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; the flag is NOT enabled anywhere (no .env change); last commit subject ends with the [worker-done ...] marker.
