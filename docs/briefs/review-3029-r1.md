Branch: claude/review-3029-r1
Size: 1 file, 60 lines
Brief-version: 2

# Brief: review website PR #3029 (create page picker matches mockup, flag organiserMatchCreatePicker, off), READ-ONLY, findings doc only

Repo 123constante/bachata-website. Review branch `claude/match-create-picker` against `main`. You did not build it. You write ONE file on branch `claude/review-3029-r1`: `docs/review/3029-r1.md`. No source or test edits. QUICK tier (look-only UI, no money, no save).

## What main lacks
A written independent review of website PR #3029. Main has no `docs/review/3029-r1.md`.

## Files
- `docs/review/3029-r1.md` (new, the only file written)

## Read
`git fetch origin claude/match-create-picker` then `git diff origin/main...origin/claude/match-create-picker`. Head is f8f4dd5c1. Main files: src/modules/organiser/p3/new/StartGate.tsx, create.css, src/modules/organiser/p3/r4/R4Shell.tsx, src/lib/featureFlags.ts, tests matchCreatePicker.flag.test.tsx and r4ShellPicker.test.tsx.

## Judge
1. Flag off (default): DOM and CSS for the create picker, R4Shell exit bar and bottom nav behave exactly as on main. Every new CSS rule is scoped under `[data-mcp="on"]` or only reachable with the flag.
2. Flag on: picker asks R4Shell for a bare frame only while mounted; the request is cleared on unmount and on route change away (no other screen loses its exit bar or nav).
3. Tiles: navigation per page unchanged, disabled tile stays disabled with its reason, one page and zero pages do not crash, long page names wrap.
4. Font stacks say `Inter Variable`; no rule leaks to other screens.
5. Tests prove the above and would fail on unfixed code.

## Output
Doc starts with `# Review of PR #3029 at head f8f4dd5c1` (sha within the first 5 lines). Findings ranked: file:line, what is wrong, concrete failing input, CONFIRMED or PLAUSIBLE, exact fix. Then exact lines at column 0 outside any code fence: `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. End with a "Not reviewed" list.

## Done =
Push `claude/review-3029-r1` once; final commit subject ends with the done marker from your prompt. Stop at 30% context with a PARTIAL marker.
