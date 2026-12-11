Branch: claude/review-3035-r2
Size: 1 file, 60 lines
Brief-version: 2

# Brief: review website PR #3035 (Home matches its mockup, flag organiserMatchHome, off), READ-ONLY, findings doc only

Repo 123constante/bachata-website. Review branch `claude/match-home` against `main`. You did not build it. You write ONE file on branch `claude/review-3035-r2`: `docs/review/3035-r2.md`. No source or test edits. QUICK tier (look-only UI, no money, no save).

## What main lacks
- a written independent review of website PR #3035 -- grep:docs/review/3035-r2.md (new on branch)

## Files
- `docs/review/3035-r2.md` (new, the only file written)

## Read
INVENTORY.md at the repo root: read it, do NOT write it; no field or state is added, so the coverage count is "0 new fields, 0 new states, 0 GAP".

`git fetch origin claude/match-home` then `git diff origin/main...origin/claude/match-home`. Head is 0f25d519e. Main files: src/modules/organiser/p3/r4/R4HomeMatch.tsx, r4HomeMatch.css, R4Home.tsx, R4Shell.tsx, r4.css, src/lib/featureFlags.ts, src/modules/organiser/p3/shell/P3Routes.tsx, __fixtures__/homeFixture.tsx and the flag tests.

## Judge
This is round 2: round 1 (docs/review/3035-r1.md on claude/review-3035-r1, PASS WITH NITS at 08ab1c9e9) found a zero-events label bug, fixed in 0f25d519e (`Add a night` becomes `Add an event` explicitly). Check that fix, then do the full list below once more at the new head.

1. Flag organiserMatchHome off (default): Home, R4Shell exit bar, header, bottom nav and r4.css behave exactly as on main. New CSS is only reachable with the flag (class r4-mh, r4-tabs-mh, .r4mh).
2. Flag on: Home shows the mockup layout for every state (tonight, sales off, drafts, Stripe cards); every button still goes where it went before; nothing real is lost (drafts, errors, empty list, zero events do not crash).
3. The fixture route /account/p3/fixture/home is not reachable in production builds with real data, or is harmless.
4. Day and month names use full names sliced to 3 letters (CI test bans quoted short names); no raw Unicode punctuation.
5. Tests prove the above and would fail on unfixed code.

## Output
Doc starts with `# Review of PR #3035 at head 0f25d519e` (sha within the first 5 lines). Findings ranked: file:line, what is wrong, concrete failing input, CONFIRMED or PLAUSIBLE, exact fix. Then exact lines at column 0 outside any code fence: `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. End with a "Not reviewed" list.

## Done =
Push `claude/review-3035-r2` once; final commit subject ends with the done marker from your prompt. Stop at 30% context with a PARTIAL marker.
