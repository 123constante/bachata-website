# Handover: ev-shell-w2b (wire the status sheets)

Done: v2/useEventStatus.tsx (quiet link, sheets, commands, navigation), EveryBody and OneOffBody swap the End card for it when organiserMatchEventPage is on and the series is live (not draft, not all-nights-cancelled), selfServeErrors COMMAND_COPY rows for the two series.remove refusals, eventStatus.css link rule, v2/__tests__/eventStatus.flag.test.tsx.
Left: 390x844 browser walk (not done), INVENTORY.md (not written), live check that WorkspaceGate never flashes the archived pop-up after remove (navigate runs right after saveNow resolves, before the workspace refetch; no test covers the gate itself).
