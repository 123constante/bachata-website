# session-sheet fix: two controls that cannot work (flag organiserMatchEventPage)

Size: 2 files, 60 lines
Design: no new look; existing chips, buttons and words only.

File: `src/modules/organiser/p3/v2/SessionSheetV2.tsx` plus a test beside the existing v2 tests.

1. Editing a session with no stored room at a venue with 2+ rooms: every Room chip is disabled
   (`fixedWhy` set, `value` null). Nothing can be chosen, so do not show the Room field at all in that
   case. A stored room keeps today's behaviour. Adding a new session keeps today's behaviour.
2. On a skipped session, "Remove this one" sends a command that changes nothing. Disable it there (and
   the legacy-look Remove button too, if it can receive a skipped row). The existing skipped reason line
   already explains why; add no new words.

Do not touch `NightBody.tsx` (another branch is changing it). Add one test per fix; each must fail
on the current code. PR body "NOT verified": phone walk.
