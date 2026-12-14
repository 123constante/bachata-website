# evvd-fix-b2: review fix on PR #3214

Size: 2 files, 4 lines
Design: the sheet now says "Fri 11 Dec" (as the mockup); tests must expect it.

Work on the existing branch `claude/evvd-fix-b` (PR #3214). Do not open a new PR.

## Change

1. `src/modules/organiser/p3/r4/__fixtures__/__tests__/eventVenueFixture.test.tsx` lines 30 and 38: replace `'This changes Friday 11 December only.'` with `'This changes Fri 11 Dec only.'`. Check the exact words the component renders and use those. unit-shard 4/4 fails on these two cases.
2. `src/modules/organiser/p3/r4/__fixtures__/eventVenueFixture.ts` line 22: the "Differences" comment says the screen shows the long date and differs from the frame. That is no longer true: remove that sentence only.

Do not touch the About or Flyer fixtures (another PR owns them). Change nothing else.
