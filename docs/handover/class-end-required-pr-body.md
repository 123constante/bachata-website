## Summary
Classes need an end time again. Only a party may be saved with no end ("till late"), and only where the save goes to the event (drafts), as in #3610.

- A class, masterclass or performance with an empty end is refused with "Add an end time.". An end before the start keeps "Ends before it starts. Check the end time.". Equal times are still refused, as today.
- Switching the type in the open sheet applies the right rule at once.
- A stored session that already has no end can still be renamed and saved. Changing its start or type asks for an end.
- `NightBody.tsx` is not changed: a test shows a stored class with no end does not block a save of another class, and no test showed a way round the sheet rule.
- The sheet has no hint that the end may be blank, so there was none to limit to parties.

The room and one-off-date fixes from #3610 are untouched. No layout change, no switch, no migration.

## Good to know
- One date of a weekly event, and a live one-off, still need an end for a party too: that server writer refuses an empty one (see #3610).
- A party with no START and no end still shows the old "Ends before it starts" line until a start is typed. Not in the brief, so left as it is.

## Tests
- 8 cases in `session.test.tsx` and `draftPutLive.test.tsx` fail on the old code and pass now.
- Two older tests changed because the owner changed the rule: the #3610 test that cleared a class's end now does so on a party (a class is refused in its own test), and the empty-end case now expects the new message.

## Verified on real data
- Shapes surveyed: read-only counts on prod. Event sessions: class 325 with both times, 10 with none, 1 with a start and no end; party 192 with both, 225 with none; masterclass 21, performance 6, workshop 2, show 1, competition 1 with both; performance 1 with none. Date-only: 64 with both, 1 performance with none. The one class with a start and no end is the shape the exception keeps editable.
- Checks run: full unit run 42840 passed, 17 failed in 5 files outside this change (4 live-contract files and integrityCouldNotRun); the same 17 fail on main. tsc run on a0f54548c4: 0 errors in branch files (docs only after that). knip, mojibake and dancer-area-isolation pass. Lint chain: 7 of 40 links red, same output on main (no-social-word, architecture, rpc-typing, years-dancing-formatter and its self-test, wallclock-brand, journey-grid); because of those the chain skipped its eslint step. Code review: no findings.
- NOT verified: a real signed-in save against prod; CI checks; eslint; the `check:images` CI step.

## Phone QA
- Sizes checked: 390x844 and 320x640, nothing spills sideways
- Walked: one-off draft with a mocked API: clear a class's end (refused, nothing sent), end before start (old message), fix and save, rename a class with no end, change its start (refused), clear a party's end and save, reload, save it untouched (nothing sent), new class with no end (refused), switch to party and back, add a party with no end. Old look: the two existing end-before-start walk cases pass.
- Not verified: a real phone; the Vercel preview (its address could not be read: api.vercel.com is blocked in this session)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBc8vdqXQ8u3PX17nG
