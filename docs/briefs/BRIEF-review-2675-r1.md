Branch: claude/review-2675-r1
Size: 1 file
Brief-version: 2

# Brief: review Website PR #2675 (after-party week picker component), READ-ONLY, findings doc only

Repo 123constante/bachata-website. Review branch `claude/party-week-picker` against `main`. You did not build it. You write ONE file on branch `claude/review-2675-r1`: `docs/review/2675-r1.md`. No source edits, no test edits, no DB write, no prod connection beyond read-only SELECT. Class: UI component with save calls (join / leave RPCs), flag VITE_ENABLE_PARTY_WEEK off, NOT mounted anywhere yet.

## What main lacks
A written independent review of Website PR #2675. Main has no `docs/review/2675-r1.md`.

## Files
- `docs/review/2675-r1.md` (new, the only file written)

## Read
`git fetch origin claude/party-week-picker brief/party-week-picker` then `git diff origin/main...origin/claude/party-week-picker`. Build brief: `docs/briefs/BRIEF-party-week-picker-W1.md` on `brief/party-week-picker`. Worker notes: `docs/briefs/HANDOVER-party-week-picker-W1.md` on the PR branch. RPC truth: admin repo 123constante/bachata-admin `supabase/migrations/20261201144611_afterparty_week_v1.sql` (get_party_week_v1, register_party_interest_v1 date-aware, leave_party_date_v1). Existing pattern: `src/modules/dancer-app/screens/nights/partyChatApi.ts`, `PartyChatCard.tsx`.

## Judge
1. RPC contract: every key read in partyWeekApi.ts exists in the merged SQL replies with that type; error codes match (not_today, date_out_of_range, already_in_city_name, chat_open, city_not_found, not_signed_in, no_dancer_profile, hidden). parsePartyWeek strictness as the brief says.
2. Saves: after EVERY join/leave (ok or not) the week is refetched and the screen draws from the week, never from the reply. No double join on fast double tap (button disabled while sending). Failed join keeps chosen chip + city selected with the error line. Leave only shown while state is `in` (chat not open).
3. Flag off or no user: zero RPC calls (check every useQuery `enabled`). Week hidden / ok:false: renders nothing.
4. Dates: chip labels use the server `today` / dates (London), not the browser clock; no `new Date('YYYY-MM-DD')` UTC shift bug in weekday/day labels.
5. Access: chips real buttons, tap size >= 48px in px (root font 13.5px trap), aria labels per brief.
6. Copy: HTML entities not raw Unicode punctuation in JSX; British English; no head count shown anywhere.
7. CSS: every rule scoped `.dancer-app[data-look="poster"] .pwk`; only existing --b-* tokens.
8. Tests: do the 48 tests prove the behaviours above (not tautologies)? Missing must-tests from the brief.
9. featureFlags.ts `partyWeek` line was left out (worker says dancer-area-isolation CI would go red). Confirm or refute by reading `scripts/check-dancer-area-isolation.mjs`; report as a note, not a block.
10. Anything in the diff beyond the brief.

## Output
Doc starts with `# Review of PR #2675 at head <40-char head sha of claude/party-week-picker>` (sha within the first 5 lines). Then findings ranked most severe first: file:line, what is wrong, concrete failing input, CONFIRMED or PLAUSIBLE, exact fix. Then, as exact lines at column 0, outside any code fence: `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. End with a "Not reviewed" list. Zero findings is valid.

## Done =
Push `claude/review-2675-r1` once; final commit subject ends with the done marker from your prompt. Stop at 30% context with a PARTIAL marker.
