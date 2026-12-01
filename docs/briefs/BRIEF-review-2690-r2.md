Branch: claude/review-2690-r2
Size: 1 file
Brief-version: 2

# Brief: review website PR #2690 (dancer page M1 look, switch off), READ-ONLY, findings doc only

Repo 123constante/bachata-website. Review branch `claude/dancer-fields-s1-show` against `main`. You did not build it. You write ONE file on branch `claude/review-2690-r2`: `docs/review/2690-r2.md`. No source or test edits, no DB write. Quick tier (UI only, behind a switch that is off).

## What main lacks
A written independent review of website PR #2690. Main has no `docs/review/2690-r2.md`.

## Files
- `docs/review/2690-r2.md` (new, the only file written)

## Read
`git fetch origin claude/dancer-fields-s1-show` then `git diff origin/main...origin/claude/dancer-fields-s1-show`. Files: src/modules/dancer-app/public-page/{DancerPageM1.tsx,PublicDancerPageV2.tsx,model.ts,dancerPageFieldsFlag.ts,__tests__/dancerPageM1.test.tsx}.

## Judge
1. Switch OFF (VITE_ENABLE_DANCER_PAGE_FIELDS unset): page output identical to main? Any change on the off path?
2. Switch ON: email and phone never rendered anywhere (contact list, copy buttons, share text, aria/test ids). Every other saved public field shown (bio, styles, languages, songs, partner block with years and note, achievements, going-to, socials).
3. Empty, long or odd data: no field, long text, missing photo, partner years min only or max only, min greater than max.
4. "Back to <same dancer>" label fix correct.
5. Tests prove the above (not tautologies); switch toggle in tests resets after each test.
6. Isolation: nothing outside src/modules/dancer-app and tests changed; switch read only via dancerPageFieldsFlag.
7. Anything beyond the brief.

## Output
Doc starts with `# Review of PR #2690 at <40-char head sha of claude/dancer-fields-s1-show>` (sha within the first 5 lines). Findings ranked: file:line, what is wrong, concrete failing input, CONFIRMED or PLAUSIBLE, exact fix. Then exact lines at column 0 outside any code fence: `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. End with a "Not reviewed" list.

## Done =
Push `claude/review-2690-r2` once; final commit subject ends with the done marker from your prompt. Stop at 30% context with a PARTIAL marker.
