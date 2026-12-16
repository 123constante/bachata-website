# BRIEF: Pause until a date, W8b fix (blocked sheet wording for day-ticket-only dates)

Brief-version: 1
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (mockup v6 blocked sheet; wording only, layout unchanged)
Size: 4 files, about 60 lines
Repo: 123constante/bachata-website. Work ON the existing branch claude/pause-until-w8b (open PR #3332); first merge origin/main into it. Push and report. Never merge or approve.
Behind the existing switch flags.pauseUntil (OFF = unchanged). No new switch.

Problem: a date with only day tickets has no night to cancel, but the sheet still says "Cancel those dates first" and shows "Go to those dates". The organiser cannot do that. The fix for such a date is a refund on the tickets screen (the row already taps there).

Inventory first: before editing, add an "INVENTORY.md" section to docs/handover/pause-until-w8b.md listing every string and button on the blocked sheet with file:line (GAPs listed), ending with a coverage count.

DO, in src/modules/organiser/p3/v2/eventStatusModel.ts (PAUSE_UNTIL copy) and EventStatusSheets.tsx (blocked branch, `fail.kind === 'blocked'`):
1. All rows have occurrenceId null: help text "Refund those day tickets first. Then pause. Or pick a later return day." (change mode: "Refund those day tickets first. Then change the date. Or pick a later return day."). Do NOT render the "Go to those dates" button (data-testid evs-see-dates). The "pick another" button stays.
2. Mixed (some null, some not): "Cancel those nights and refund the day tickets first. Then pause. Or pick a later return day." (change mode: "... Then change the date. ..."). Button stays.
3. No null rows: exactly today's text and button.
4. Look at T.blockedHead and blockedTitle: if either tells the reader to cancel dates, apply the same rule. Otherwise leave them.
5. Tests (table: all null / mixed / none null, x pause / change): help text and button presence. Run them against the unfixed code first: the all-null and mixed cases must fail.

Update docs/handover/pause-until-w8b.md (Verified / Not verified, PR body).

## Files
- src/modules/organiser/p3/v2/eventStatusModel.ts
- src/modules/organiser/p3/v2/EventStatusSheets.tsx
- src/modules/organiser/p3/v2/__tests__/pauseUntilW8b.test.tsx
- docs/handover/pause-until-w8b.md
