# Handover: extra date S4b fix 2

All in `RemoveExtra.tsx` + `__tests__/removeExtra.test.tsx`.
1. `removeDateCommand` no longer exported (knip).
2. `refusalText` drops "What you typed is still here." from the offline message in the remove sheet only; shared `OFFLINE_SAVE_MESSAGE` unchanged.
3. A thrown error shows `RX.failed`, never the raw message.
Tests added for 2 and 3. Not verified: browser walk.
