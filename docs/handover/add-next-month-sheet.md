# Handover: Add next month, website slice B (dt_46e38ba36b6b)

Branch `claude/add-next-month-sheet`. Brief: `brief/add-next-month-sheet:docs/briefs/BRIEF-add-next-month-sheet.md` (sha 439c375).

## Done
- `p3/model/addMonth.ts` (new, pure): `blockDates`, `monthPreview` ("Class i of n · <day>", year after 31 Dec),
  `defaultFirstDate` (last running class + 7, else the same weekday on or after today), `defaultCount`
  (course_total_sessions, 1..16; none stored: 4), `monthProblem` (past / cap / taken with Skip / every date skipped),
  `monthAccess` (live / paused / ended+archived / draft), `monthFailure` (server refusals -> sheet words),
  `classNumbers` ("Class n of N" per block, block_no null = 1, cancelled and breaks not counted).
- `p3/screens/AddMonthSheet.tsx` (new): the sheet. One key per form through KeyRing (a change of date, count or skips is a
  new plan, so a new key); a ref guard so a double tap sends once; "Adding…" while sending; after an error the workspace is
  re-read BEFORE the note shows (not on no-signal); "Try again" after no signal; "Sign in again" keeps the draft in
  sessionStorage and returns to All dates with the sheet open.
- `AllDatesScreen.tsx`: a course shows "Add next month" in place of "Add a date" (live); paused / ended show the line
  instead. The draft lives in All dates, so Close then re-open keeps it. Success: sheet closes, filter Coming, toast "N classes added".
- `data/dates.ts`: `PLAN.addBlock(first, count, skip)` (`to: 'block'`), `sendPlan` sends it through `runAddNextBlock`
  (`shared/selfServeApi.ts`, owner_add_next_block_v1). All dates rows of a course carry "Class n of N" (coming rows; Done rows keep Done).
- `shared/seriesModel.ts`: parses `occurrences[].block_no` and `series.course_total_sessions` (whole-row snapshot, read on prod).
- `model/status.ts`: a finished live course now reads "Your course has finished. Open it in Events and tap Add next month to keep the same link."; one-off keeps the old words without "or a course".
- Tests: `model/__tests__/addMonth.matrix.test.ts` (42), `screens/__tests__/addMonth.screen.test.tsx` (18), nextUpAdvice row updated.
  Repeat: a course with a custom / weekly / no rule never gets a `series.set_recurrence` plan (repeatAccess + repeatPlan).

## Course + "Add a date" today (brief item 1)
Before this PR All dates showed "Add a date" for a live course (addDateWhy has no course arm); organisers reach All dates
from the P3 event page (`/account/p3/events/:id/dates`). This PR swaps it for "Add next month" on a course.

## Decisions to check
- Draft course: no button, line "Put the course live first to add next month." (not in the brief; 0 draft courses on prod).
- Conflict copy: the brief's own words (the live ConflictNote talks about "this date", not a course).
- No course_total_sessions: default count 4 (0 such courses on prod).
- Brief item 8: `types.ts` NOT regenerated: `npm run gen:types` refused ("Invalid access token"); the MCP route would
  dump 18k lines into a context-capped worker. The call goes through the file's existing `UntypedRpc` boundary
  (same as organiser_claim_hints_v1). Next: regenerate with a working token, then swap to `supabase.rpc`.

## Verified
- Prod shape survey (read-only): 20 courses (10 live, 8 ended, 2 archived, 0 paused/draft); course_total_sessions max 16, none null;
  139 course dates, all block_no null; owner_add_next_block_v1(p_envelope jsonb, p_first_date date, p_count integer, p_skip jsonb) and its refusal texts read.
- vitest: whole `src/modules/organiser/p3` (13161 passed; the one ASCII-guard failure fixed and re-run); `/code-review` low: no findings.
- tsc run on 001eddf (`tsc -p tsconfig.app.json`): 0 errors in branch files (25 repo-wide, baseline 106).
- `npm run check:mojibake`: clean.

## Not verified
- Browser walk at 390x844: not done (the lead walks it on a phone).
- Vercel preview URL: api.vercel.com blocked by this session's network policy.
- PR not opened: the brief bars `gh api`, and gh porcelain is refused here. Body is in this file's sibling below.
- A real add against prod: never (read-only).
