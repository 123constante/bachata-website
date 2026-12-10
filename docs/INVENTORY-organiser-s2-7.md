# INVENTORY S2.7: draft sync holes (review 2974-r1 A1, A2, N1, N3)

Brief `brief/organiser-s2-7-draft-sync-holes`; do-not-start check passed (main has all five names).

| # | Item | Where | Test (serverDraft.holes.test.tsx) | Failed on main |
|---|------|-------|------|------|
| 1 | A1 lost reply: stored copy forgets the value too (`rememberEarly()` after `fieldsSent = null`) | `syncFields` catch | A1 lost reply then reload then value put back still sends | yes |
| 2 | A2 create not answered: `fieldsSent = null` (`sentFields(false)`) | `earlyCreate` catch | A2 lost create reply then changed name still writes the name on Save | yes |
| 3 | N1 Save's create: city only with a Venue, that Venue's city (`ensureCity` = `draftCity`) | `ensureCity` | N1 switch ON/OFF: no Venue leaves the city out; with a Venue sends that Venue's city | no-Venue: yes (both); with-Venue: passes on main (guard) |
| 4 | N3 hidden tab / page hide waits 10 s after the last send (`HIDE_GAP_MS`); a real unload (pagehide, persisted false) always sends | leave effect | N3 five hides in 10 s send once; Save inside 10 s still sends; leaving inside 10 s still sends; page unload inside 10 s still sends | five hides: yes; leaving: yes; Save: passes on main (guard) |
| 5 | Typed input kept on every refusal | (no code change) | typed input kept on every refusal: early create, hidden-tab sync, Save | passes on main (guard) |
Coverage: covered 5 of 5.
