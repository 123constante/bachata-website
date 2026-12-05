Branch: claude/build-explore-a
Size: 4 files, ~120 lines
Brief-version: 1
Model: sonnet

# Fix review FAIL on PR #2875 (Explore filters, flag searchExplore OFF): push fixes onto the SAME branch claude/build-explore-a

Do NOT open a new PR. Check out claude/build-explore-a (head 7405e97), commit the fixes on top, push. Independent review found these (full text: docs/review/2875-r1.md is NOT in the repo; the findings are below).

Scope: logic fixes only; no layout change (only one new footer text line). No INVENTORY.md needed (no new screen); end your report with a coverage count: fixes 1-5 each done with a test, N of 5.

## Must fix (blocker)
1. `search_public_v8` caps `p_section_limit` at 50 (`LIMIT GREATEST(LEAST(COALESCE(p_section_limit,12),50),1)`; admin migration 20261205145701_search_public_v8.sql line 164). The results page asks 60/120/180/200, so "Show more" re-fetches the same 50 rows, blanks the grid and jumps to the top. Fix: results call uses `p_section_limit: 50` (constant, one place, comment says "v8 caps at 50"). REMOVE the "Show more" button and its limit state. When `event_count > 50` show a line under the grid: "Showing the first 50 of N. Add a filter to narrow it down." (N = event_count; use &hellip;/entities for punctuation). Update `fakeRpc` in `src/components/search/__tests__/explorePanel.test.tsx` to cap at 50 exactly like the real function, and rewrite the 230-event test to assert: 50 cards, the "Showing the first 50 of 230" line, no Show more button.

## Should fix
2. Level-row probe (ExplorePanel.tsx ~566-571) only inspects the first 8 events. Make the probe call use `p_section_limit: 50` and check all returned events for a non-null `derived_level`. Add a test: only the 9th event has a level, row visible.
3. v8 stops filtering finished events once any date bound is sent (v8.sql ~line 89). In `exploreFilters.ts` (~821-843) clamp `p_date_from` to today's London date when the pick would be earlier (a custom "Pick dates" From in the past becomes today). Use the existing `londonDate.ts` helper, never `new Date()` date maths. Note the remaining gap (an event that ended earlier today can show under "Tonight") in a code comment as accepted; do not try to solve it. Add a test for the clamp.
4. Raw en dash in a pill label (`exploreFilters.ts` ~881): use the `–` escape / existing entity convention, not a raw character.
5. "Pick dates" with no dates entered must not add a "Dates" pill (it runs the same query as Upcoming). Add a test.

## Do not
Touch anything else. No migration. No slice B work. Do not change flag-off behaviour. Run `npm run test:unit` for the explore tests, `npm run lint`, and tsc; all green before push. Files over 2 KB via scripts/safe-edit.py / safe-write.py.
