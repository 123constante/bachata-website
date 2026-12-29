## Summary
An admin can create a festival and edit it in the organiser event editor: days and sessions, passes, pictures, ticket link, moving the first day, a copy, putting it live, and its status (pause, end, take off). An organiser on their own festival still gets today's editor.

- Moving the first day: a draft sends its new first day. Any other festival moves its one date row (`occurrence.bulk_shift`). The server skips a row dated before today and still answers "ok", so once the festival has started the move is off and the row says why.
- Create: a try whose answer was lost may be on the server, so the form shuts on what was sent. "Try again" sends the very same command and key; "Start over" is a new festival with a new id. Once the draft is made, the admin goes to that draft (with a notice if its days or flyer did not finish). Blank days are sent once, only against the version the create left.
- Status: the admin bar and status sheet every other event has (`AdminBar`, `EventStatus`), unchanged. The other saves wait until the page has read the event again.
- Session rows show the level in words.
- The new-festival form scrolls: the shell draws a create route without a scroller, so at 320x640 "Create draft" sat under the tab bar. The festival page's last row now scrolls clear of the Share bar.
- Programme saves send every row as it was read with only the edit applied, against the version read. The first day cannot be removed (button off, with the reason).
- `editorGate.test.tsx` gained one mock line earlier in this PR; its assertions are unchanged.
- Fix round size: 9 code and test files against the brief's 8 (`FestivalExtras.tsx` gained one `loading="lazy"`, for the image check), and over its 250 lines; about half is tests.

## Review round (one, before commit)
Fixed: a flyer still loading when Create is tapped; a gateway timeout treated as a refusal (could make a second copy); a class typed for one day saved on another; the flyer step overwriting later edits; an old create writing over a form started afterwards; unsaved pictures losing their notice; a save straight after a status move blaming someone else.

Not fixed, outside this brief:
- The only session on a day cannot be removed (the shared sheet counts that day's sessions only).
- A stored `competition` session: a new type, level or teacher is dropped without a word.
- A pass that never named days (3 of 50 in production) cannot be edited without adding days.
- A copy whose pictures step is refused stays locked until the page is reloaded.
- An admin's festival page has no History, and no "Bring back" for a cancelled festival. `/events/:id/all` leads to this same page, so there is no old screen to fall back on (an earlier version of this text said otherwise).
- Reported by the review, not checked by us: a festival made here may have no stored start time, so its public page could look finished during the first night. Check one end to end before using this for a real festival.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-29. 17 festivals, one date row each: 6 live (all still to come), 8 ended, 2 archived and 1 draft (all with a past row). None has a cancelled row or a first day that differs from its row. The server code was read for the version check, the replay by key and the past-row rule.
- Checks run: 43 festival tests (10 of the new ones fail on the code before this fix), typecheck, eslint on the folder, check-knip, dancer-area-isolation, mojibake, onboarding-write-doors, integrity, legacy tables and RPCs, image widths, p3-specs-not-skipped, plan hygiene, workflow artifacts, entry points and going RPCs are green. Full unit suite: 47,633 passed, 17 failed; the same 17 fail on main in this sandbox (12 need the live database, 5 come from the sandbox NODE_PATH and pass without it).
- Already red on main, same findings there: lint:architecture, check:rpc-typing, check:images strict; check:p3-refusal-reasons cannot run on main either. None names a file of this PR.
- NOT verified: no real save was sent to a server, so pause, end and take off on a real festival were not seen landing. The server refuses to end a festival that has not run yet, so "End the event" on a coming one shows that refusal. Moving a draft whose old date row is in the past was not tried for real. A real phone was not used.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked, on the real app with made-up answers: the festival page as live and coming, live and started, ended, draft and cancelled; the status and pause sheets; a day with a session; the new-festival form filled and sent, no signal, reload, try again, and the unfinished notice. Nothing spills sideways. The last row ends 47px above the Share bar.
- Not verified: a real phone; signed-out and sign-back-in on the new-festival form.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAZuwR74n78JyV7CaV
