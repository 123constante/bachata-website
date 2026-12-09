# Handover: organiser team guards A (P384, P376)

Done: flag `organiserTeamGuardsA` (VITE_ENABLE_ORGANISER_TEAM_GUARDS_A, default off). P384 raffle series switch blocked for manager/contributor with owner note; P376 live ticket editor asks the owner (Send them a message, t-pay-send), no Save for team members. Tests: src/modules/organiser/p3/__tests__/teamGuardsA.test.tsx (13; 6 fail on unfixed code).
Left: 390x844 browser walk not done; flag stays off until owner enables it.
tsc run on branch head: 0 errors in branch files (4 pre-existing TicketEditor.tsx errors about wrote/createdId exist on main too).

## Review fix round (brief organiser-team-guards-a-fix)
Done: askOwner no longer overrides switchedOff / Stripe waiting (Save still hidden for non-owner via hideSave); audience buttons disabled for non-owner/admin when flag on; role allow-list; Send swallows only AbortError, falls back to clipboard, then shows the text; seriesName fallback "our event". 25 tests in teamGuardsA.test.tsx; all of src/modules/organiser/p3 vitest green (293 files).
tsc run on pre-commit tree: 0 new errors in branch files (the TicketEditor.tsx wrote/createdId errors exist on main too). eslint: 0 errors. check:mojibake clean.
Not verified: 390x844 browser walk; real-data shape survey (flag off by default).
