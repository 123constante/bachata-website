# Fix 1: State looks, part A (website#3046) must match the mockup
Brief-version: 1
Branch: claude/match-states-a (existing PR #3046; add commits to it, do not open a new PR)
Lane: normal, Sonnet. Repo 123constante/bachata-website.
Size: 3 files, 40 lines
Design: frozen mockup states-kit. Part A brief: docs/briefs/match-states-a.md on brief/match-states-a.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. CSS-only fix: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Why
A 390x844 screenshot diff of the preview failed: loading 0.77%, slow 2.2%, error 11.6%, not yours 11.9% (limit 0.5%). Flag organiserMatchStates stays off by default; flag-off screens must stay byte for byte as today.

## Fix
1. Gate states must cover the whole screen, as in the mockup: no grey "Back to bachatacalendar.co.uk" bar, no page-switch / organiser header, no bottom nav, no card or main padding around the kit screen. The shell is src/modules/organiser/p3/r4/R4Shell.tsx; do NOT edit it. Use CSS `:has(.org-state-kit.org-screen)` in stateKit.css, the same way src/modules/organiser/p3/v2/v2.css:28-30 and p3/new/create.css:105 do it. The header exists in two shapes: class r4-header, and (flag switchPillV2) an inline-styled header with data-testid="r4-header" (inline display needs !important). The bottom nav is .r4-tabs; also remove any padding-bottom the frame reserves for it. Check which wrappers around the gate add padding and zero only those.
2. .org-main and .org-ghost text must be weight 700. Today `font:inherit` comes after `font-weight:700` and resets it to 400. Put `font:inherit` first.
3. The sub text under the state title (.org-state p) must be 15px. It renders about 13px today; find the rule that wins and beat it from stateKit.css.

Target (CSS px at 390 wide): "‹ My events" at left 16, row top 10, height 40; title 21px bold, centred; sub text 15px #6b5f57; primary button full width minus 24px each side, height 52, radius 16.

## Tests
Extend src/modules/organiser/p3/screens/__tests__/matchStates.flag.test.tsx only if needed. jsdom cannot check :has styles; a text assertion on stateKit.css for the shell-hiding selector is enough.

## Do NOT touch
INVENTORY.md, R4Shell.tsx, r4.css, EventCalendar.tsx, calendar/*, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*.

## Done when
Pushed to claude/match-states-a, CI unit tests green, PR body "Verified on real data" block still accurate (add "layout not re-checked in a browser by the worker").
