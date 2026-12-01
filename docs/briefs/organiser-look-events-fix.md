Branch: claude/organiser-look-events
Size: 2 files, ~120 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: fix PR #2693 so Events matches the mockup EXACTLY (same branch, same PR)

Independent review of #2693 head 592254a3b = FAIL: logic fine, look not exact. Owner rule: "I want the exact build as the mockup." Push fixes to the SAME branch `claude/organiser-look-events` (PR #2693). NEVER run `gh api`. INVENTORY.md: nothing new to inventory beyond the original brief `docs/briefs/organiser-look-events.md` (on branch brief/organiser-look-events); keep its coverage count, and add one line for each fix below. Exact look source: the mockup CSS below (copied from the published mockup https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, Events = screens 1-2).

## What main lacks
- Exact mockup tag pills, bare list rows and "Past nights" heading are not in `R4EventsV2.tsx` yet (the PR file is not on main) -- #2693

## Files
All fixes are in `src/modules/organiser/p3/r4/R4EventsV2.tsx` and `src/modules/organiser/p3/r4/__tests__/r4EventsV2.matrix.test.tsx`:
1. Tag: a 24px-high pill, padding 0 10px, radius 999, font 13px/600. Tone from `row.pill.tone`: ok = bg #e2f4ea, text #17663f; warn/other = bg #fde8dc, text #8a3510. Selling and Sales off must look different. Never plain text.
2. Lists: NO bordered card around rows. Bare list; each row min-height 56px, padding 6px 0, gap 12px, `border-top: 1px solid #e4dbd2` between rows (not before the first). List headings ("This week", "Later", "Past nights"): 14px, weight 600, colour #5f5248, margin 0 0 4px (NOT the kicker orange).
3. Past nights: a heading "Past nights" over ONE row reading "<N> past night" / "<N> past nights" with a right chevron; tapping it opens the same past list as today.
4. Tokens (exact): muted text #5f5248 (not #6b5a50); big-number label 18px weight 600 colour #1d0a03; headline 28px weight 700 line-height 1.15; sub text 16px #5f5248; button radius 15px, font 17px weight 600, min-height 52px, bg #f0703a, text #1d0a03; date block width 44px centred, weekday 11px weight 600 UPPERCASE letter-spacing .04em colour #5f5248, day number 20px weight 700; row name 16px weight 500; row second line 13px #5f5248; hero card 1px #e4dbd2 border, radius 20px, padding 22px 20px 20px; kicker 14px 600 #a8461a; big number 72px weight 700 tabular-nums letter-spacing -0.03em; page background white.
5. `dayBlock`: only treat the first word as a weekday when it is a real weekday name (Mon..Sun or full names); a place name like "Studio 68 London" must not become a date block. Add a test.
6. Tests: add flag OFF renders the old screen (no `organiserLookEvents` face), the `redirect.to` path, and both tones render different pill colours. Existing tests stay green.

## Do not touch
Everything outside R4EventsV2.tsx and r4EventsV2.matrix.test.tsx. No new reads. No model change.

## Done when
`npx vitest run src/modules/organiser/p3/r4` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Final commit subject: `fix(organiser): Events look matches the mockup exactly [worker-done <ticket>]`. Update the PR body (keep Verified on real data + Phone QA blocks, honest Not verified).
