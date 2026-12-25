# Handover: organiser create screen keeps the flyer (dt_d62577d1ecf7)

- Done: everything in the brief, on `claude/editor-flyer-keep`.
- Left: **open the PR**. `gh pr create` is refused in the cloud session and the ticket forbids `gh api`. So no PR checks have run yet, and the preview URL still has to go in the PR body.
- Open it here: https://github.com/123constante/bachata-website/pull/new/claude/editor-flyer-keep
- Title: `fix(organiser create): the picked flyer comes back after a reload`
- tsc run on f9e75da: 0 errors in branch files (this commit after it is docs only).

PR body, ready to paste (both body checks exit 0 on it):

---

## Summary
**What an organiser notices:** pick a flyer on the New event screen, then reload the page or go Back, and the flyer is still there with the rest of the draft. Before, the typing came back and the photo was gone. If the event saved but the flyer did not upload, a reload now shows the same "not all of it saved" card, and Try again sends the flyer to that same event. Signing out clears the flyer and the typed draft from the phone.

How it works:
- One shared helper, `p3/new/flyerStore.ts`, keeps the file in IndexedDB by user id and draft id. All three create screens use it.
- The file is deleted only when the cover command is confirmed, when the draft is thrown away or replaced, or at a chosen sign-out. Records of other drafts go after 24 hours.
- An uploaded address is remembered, so a retry never uploads the same file twice.
- An expired session keeps the flyer and the typed draft. If a different person then signs in on that tab, both are dropped.
- Storage off or full: the screen works as before.

Beyond the brief's file list: `CreateStepsV2.tsx` (4 lines), because it is the third create screen. Over the 300-line cap: about 260 lines of code plus a 342-line test file.

No server, database, switch, layout or copy change.

## Verified on real data
- Shapes surveyed: read-only counts of production events by status, format and cover. Drafts: 5 with a cover and 1 without; every live, paused and ended event has one. The kept flyer itself lives only on the phone, so no server shape feeds it.
- Checks run: 27 new tests over the three screens (the first 22 were also run on unfixed main: 15 failed there); full unit suite in 6 parts; tsc 0 errors; knip, dancer-area isolation, mojibake and integrity pass. Red here and identically red on main: 17 unit tests (12 need a production API key, 5 need TypeScript to be missing from the temp folder), 7 `npm run lint` links (no-social-word, architecture, rpc-typing, years-dancing-formatter and its self-test, wallclock-brand, journey-grid) and strict check:images. One door short-code test failed once under load and passed when run alone.
- NOT verified: a real upload to production storage, and a real signed-in organiser account.

## Phone QA
- Sizes checked: 390x844 and 320x640 (nothing spills sideways)
- Walked: real Chromium with a faked server, on all three create screens: pick a flyer, reload, leave and go Back, flyer still there. On the plain form also: upload fails, reload, Try again, one upload, one cover command, stored flyer gone.
- Not verified: iPhone Safari, a real phone, and the failed-upload walk on the four-step and one-page screens (the one-page screen has a unit test for it).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDwJuHP8uNV26nCN2L
