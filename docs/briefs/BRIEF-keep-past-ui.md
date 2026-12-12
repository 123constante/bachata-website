# BRIEF: Remove event keeps past dates (organiser screen, switch off)

Model: sonnet. Repo: bachata-website. Branch: claude/keep-past-ui (from main). One PR.
Read this file with `git fetch origin brief/keep-past-ui && git show FETCH_HEAD:docs/briefs/BRIEF-keep-past-ui.md`. NEVER run `gh api`.

## Why
Removing an event that has run must END it, so past dates stay on the organiser page. The server command
`series.remove` is already live on prod (admin#3242, migration 20261212142419). Nothing calls it yet.

## Server contract (do not change the server)
- Command kind `series.remove`, payload `{}` or `{"today_session":"ran"|"not_running"}`. No other keys.
- Server decides: no counting past date = archived; else = ended.
- Refusals: `invalid_transition: series_has_sales <tickets|guest_list|raffle> <YYYY-MM-DD>`;
  `permission_denied: this event is <status> and has past nights; ending it needs an admin`.

## Switch
`organiserKeepPast: import.meta.env.VITE_ENABLE_ORGANISER_KEEP_PAST === 'true'` in `src/lib/featureFlags.ts`.
Switch OFF: the screen, words and command are byte-for-byte as today.

## Files
1. `src/lib/featureFlags.ts`: the switch.
2. `src/modules/organiser/shared/seriesCommands.ts`: add `'series.remove'` to `OWNER_COMMAND_KINDS`; add
   `seriesRemoveCommand(todaySession)` shaped like `endRunCommand`.
3. `src/modules/organiser/p3/data/eventPage.ts`: pure `removePlan(ws, today, answer)` + the words below +
   pure `removeBlocked(message, today): string | null`. Keep `removeCommand()` unchanged:
   `useCreateSave.ts` (draft discard) still uses it. Do NOT touch `useCreateSave.ts`.
4. `src/modules/organiser/p3/screens/StatusSheet.tsx`: the Remove step.
5. `shared/__tests__/seriesCommands.test.ts`: the mirror list, plus table-driven tests for
   `removePlan` / `removeBlocked` (same file; no new test file).

Size: 5 files, 250 lines

## removePlan
- tonight = `tonightDate(ws, today)` is not null (a date today that is not cancelled).
- kept = dates not cancelled, `< today`, or `= today` when answer is `'ran'`; and, when
  `ws.series.created_at` is set, not before its London day.
- stays = kept.length > 0.
- going = coming dates that come off (reuse `endPlan(ws, today).going`).
- command = null while tonight and no answer; else `seriesRemoveCommand(tonight ? answer : null)`.

## Remove sheet, switch on (spec from the approved mockup; exact words, classes, order)
Sheet title unchanged: `Remove <name>?`. In this order:
1. If stays: `<div className="p3-card p3-inset"><span className="p3-row-s">Stays on your page</span><strong>TEXT</strong></div>`.
   TEXT = one kept date: `Wednesday 12 August` (`fullDate(date, today)`). More: `4 dates, last Thursday 12 November`.
   If `ws.hasMore` (older dates not loaded): `last Thursday 12 November`.
2. If tonight: `<fieldset aria-label="Did tonight happen?" style={{border:0,margin:0,padding:0}}>`,
   `<p className="p3-note">Did tonight happen?</p>`, `<div className="p3-row-s" style={{display:'flex',gap:8}}>`
   two `<button type="button" className="p3-btn p3-btn-line" aria-pressed>`: `Yes, it ran` and `No`.
   The picked one is prefixed `✓ `. No default.
3. If stays and going is not empty: `<p className="p3-warn">These dates coming up will go (3): Thursday 17 December, Thursday 24 December, Thursday 31 December.</p>`
   Same builder as the End sheet (first 4, then ` and N more`); share it, do not copy it.
4. `<p className="p3-note">`: stays: `It moves to Finished in your events. No new dates show in the calendar.`
   Not stays: the existing `STATUS_COPY.removeSub`. While tonight is unanswered and not stays: no note.
5. Existing error line, then `p3-stack-s`: `p3-btn p3-btn-danger` `Yes, remove it` (disabled while busy
   or while tonight is unanswered; test id `p3-remove-confirm`), then `p3-btn p3-btn-line` `Keep it`.
Success: toast `Moved to Finished.` when stays, else `Removed from your events.`; both `undo: null, removed: true`.

Status list row "Remove event", switch on: when the event stays (kept dates exist), its subtitle is
`It moves to Finished in your events. No new dates show in the calendar.` instead of `removeSub`.

## Blocked sheet (after a refusal)
Same title, then only `<p className="p3-warn" role="alert">SENTENCE</p>` and one `p3-btn p3-btn-line` `Keep it`.
- tickets: `Tickets are sold for Thursday 17 December. Cancel that date first, then remove the event.`
- guest_list: `People are on the guest list for Thursday 17 December. Cancel that date first, then remove the event.`
- raffle: `There are raffle entries for Thursday 17 December. You can remove the event after that date.`
- ending needs an admin: `This event has run before and is not live now, so only the Bachata Calendar team can remove it.`
Date = `fullDate(serverDate, today)`. Any other error: today's error line, sheet and answer kept, retry works.
Read how `commandErrorMessage` gets the server text and match the same field.

## Done
- Every `removePlan` and `removeBlocked` case tested. Switch off = `series.set_lifecycle` archived and today's words.
- Lint, unit tests, type check green in CI. No other screen changed. Not verified items listed in the PR body.
