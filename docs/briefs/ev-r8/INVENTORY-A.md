# INVENTORY-A: useOwnerCommand callers and cancel-reason senders

| # | Screen | Command | Offline behaviour (after fix) | Person sees | file:line |
|---|--------|---------|-------------------------------|-------------|-----------|
| 1 | Add flow, every step save | series.* / occurrence.* | fails once, never replayed | `commandErrorMessage`, typed input kept (state in the step) | flows/add/useFlow.ts:41,56 |
| 2 | Organiser home "Start it again" | series.set_lifecycle live | fails once, never replayed | `selfServeErrorCopy` message, home reloaded | p3/r4/MatchStates.tsx:54,60 |
| 3 | Night page cancel, "No reason" | occurrence.cancel (via useSendOnce, not useOwnerCommand) | n/a | label from loaded list; disabled if absent | p3/v2/CancelNight.tsx:28 |
| 4 | Weekly "Cancel the event", "No reason" | occurrence.cancel x N | n/a | same | p3/v2/StatusSheets.tsx:52 |
| 5 | Cancel-all via status hook | occurrence.cancel, label read by /^no reason$/i | n/a | already label, never empty | p3/v2/useEventStatus.tsx:77,115 |
| 6 | R4 cancel sheets (chips) | series.cancel_one_off with list label | n/a | label from list | p3/r4/R4CancelSheet.tsx:34, R4CancelSheetV2.tsx:35 |
| 7 | Classic cancel sheet | cancelEventCommand(label) | n/a | label from list | p3/screens/CancelEventSheet.tsx:64 |

Coverage: 7 of 7 rows checked; callers of useOwnerCommand: 2 of 2 (rows 1, 2), both catch the rejection and show their message.
GAPs: none found. Row 5 matches the label by text rather than key (left as is, already sends a real label).
