# Festival headliners organiser screen, review fix 1 (PR #2916)

Size: 2 files, 120 lines
Model: opus

Work ON branch `claude/headliners-web-organiser` (PR #2916 is open; push to it, open no new PR). Read this brief with
`git fetch origin brief/headliners-web-organiser && git show FETCH_HEAD:docs/briefs/headliners-web-organiser-fix1.md`.
Review: `docs/review/2916-r1.md` on `claude/review-2916-r1` (read it first). Write no migrations. Never run `gh api`.

Design: owner-approved mockup F, https://claude.ai/artifact/R3udxiMCD5XfPrmMHLntWL, and the original brief
`docs/briefs/headliners-web-organiser.md`. No look change in this fix.

Inventory first (small, fix-only): before changing code, write a short INVENTORY.md section in your handover listing each
state of this screen (loading, load failed, empty, dirty, saving, save refused, ended, onboarding refusal) with
`file:line` and any GAP. End with a coverage count.

## Files
- `src/modules/organiser/p3/screens/HeadlinersScreen.tsx`
- its test file

## Fix
1. HIGH: Back link, browser Back and tab taps must not discard unsaved picks without asking. Use the same unsaved-changes
   guard the Details and Prices screens use; typed or picked input is never lost silently.
2. HIGH: `staleTime: Infinity` reopens a cached list and the full-replace save can delete rows added elsewhere. Reload the
   list from the server every time the screen opens, and do not let a save go out from a list that is not that fresh load.
3. MEDIUM: an onboarding refusal says "Check your connection". Show what the other organiser save screens show for the
   same refusal, with a way forward.
4. Add `key={ws.series.id}` on the screen, as Details and Prices have.

Leave the other two nits alone.

## Tests
Do not mock the unsaved guard away. Add one test per fix 1 to 3; run them against the unfixed code first and see them fail.
