# Handover: ev-shell-w2b (wire the status sheets)

Done: v2/useEventStatus.tsx (quiet link, sheets, commands, navigation), EveryBody and OneOffBody swap the End card for it when organiserMatchEventPage is on and the series is live (not draft, not all-nights-cancelled), selfServeErrors COMMAND_COPY rows for the two series.remove refusals, eventStatus.css link rule, v2/__tests__/eventStatus.flag.test.tsx (27 tests), matchEventShell.flag.test.tsx gets two mocks.
Left: PR not opened (plain git only here; open from claude/ev-shell-w2b), 390x844 browser walk, INVENTORY.md, live check that WorkspaceGate never flashes the archived pop-up after remove (navigate runs right after saveNow resolves, before the workspace refetch lands; no test covers the gate itself), real-data shape survey.
tsc run on the commit before this one: 0 errors in branch files. Organiser vitest suite green apart from the 3 matchEventShell tests, fixed after (77 pass in those two files). check:mojibake clean.
Not run: npm run pre-ship, CI-equivalent local steps, /code-review.

PR body draft:
## Verified on real data
- Shapes surveyed: none (no survey run); statuses from the brief's prod counts used as test shapes.
- Checks run: vitest p3/v2 + shared, tsc, eslint, check:mojibake.
- NOT verified: WorkspaceGate pop-up after remove, server refusals against the real RPC, pre-ship, CI.
## Phone QA
- Sizes checked: none.
- Walked: nothing; flag organiserMatchEventPage is off.
- Not verified: 390x844 walk of the link and all five sheets.
