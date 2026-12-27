# Handover: venue link fill, website (P795)

PR #3810, branch `claude/venue-link-fill-draw`. Build finished; code head f9df80d, this file is the only change after it.

- tsc run on f9df80d: 0 errors in branch files.
- Unit suite on f9df80d: 45240 passed, 17 failed (12 contract tests need the live database key; 5 in `integrityCouldNotRun`, same 5 on main).

## Left for the orchestrator
1. **PR body is NOT set.** `gh pr edit` is refused in this session (HTTP 403, GraphQL) and the ticket forbids `gh api`. Paste the text below the line; both body checks passed on it.
2. Preview URL not found: this sandbox cannot reach api.vercel.com. Take it from the PR.
3. CI results per job were not read, for the same reason as 1.
4. Release the admin job `claude/venue-link-fill-lookup` first, then try one real Google Maps link on a phone.

---

## Summary
A pasted Google Maps link now fills street, postcode and city on the add-venue card, one row per detail, blanks marked. Screens are the ones approved 2026-12-27 (commit 4bc8a2a90). Brief: `docs/briefs/venue-link-fill-web.md` on `brief/venue-link-fill-draw`. The admin job `claude/venue-link-fill-lookup` releases first; until then the rows show as missing and saving still works.

Fixes on top of the drawn screens:
- The postcode route stays on the form while a name is typed.
- A bad website says "That website doesn't look right" on the card row and the form row too. It is not saved; the venue still saves. `mailto:` and `javascript:` text now counts as bad.
- `lookupLink` dropped the street the server sends; now kept.
- Behaviour lost in the redraw, restored: a postcode typed after the pin was picked is checked against the pin again.
- A changed name drops what the old match filled; typed, linked and picked values stay.
- Typed details survive close and reopen after a pin drag. An address box the organiser cleared is not refilled.
- A looked-up phone with two numbers keeps the first.
- "Paste link": going back while the browser asks for the clipboard no longer starts a lookup.
- Closing the Photo or Floor panel no longer moves the cursor to an address box.

Tests: 76 failed after the redraw. They now wait for Save to open (it says "Checking..." during the lookup, as drawn) and read the approved rows; no test was removed. New: `venueLinkFill.test.tsx` and three "Paste link" tests; 13 of them failed on the unfixed code.

Size: 14 code and test files plus a handover (brief said 12): the redraw also broke tests in `DoorPage` and `eventVenueFixture`.

## Verified on real data
- Shapes surveyed: 80 venues, read-only counts: 5 no street, 0 no postcode, 65 no website, 67 no phone, 0 websites without http(s), 0 phones with two numbers; longest name 42, street 87, website 139 characters. The walk used a 42-character name and an 85-character street.
- Checks run: full unit suite in 3 shards, tsc (0 errors), knip, dancer-area isolation, mojibake, lint chain, one code-review round. Failing here: 12 contract tests that need the live database key, 5 in `integrityCouldNotRun` (same 5 on main), 7 lint links and `check:images` strict (same on main); `check:years-dancing-formatter:self-test` also red, not compared with main.
- NOT verified: a real Google Maps link against the released lookup function (server job not released from here); a real save (the walk answered it locally); the remaining CI jobs were not run locally.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill on any screen measured.
- Walked: Find it by, Google Maps link, Paste link, card, website panel, failed save, form, reload, start again, postcode route, set-up flow; each with a server that sends the new keys, an old server, and the lookup down. Done before the last commit (cleared box, cursor), which is covered by unit tests only.
- Not verified: a real phone, real clipboard permission prompts, real map tiles, the Vercel preview.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAVU3efLbKh5aKqxMr
