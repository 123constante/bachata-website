## Summary
An admin can create a festival and edit it in the organiser event editor: days and sessions, passes, pictures, ticket link, moving the first day, a copy, and putting it live. An organiser on their own festival still gets today's editor. **PARTIAL: one known bug at 320 wide, see NOT verified.**

- Moving the first day: a draft sends its new first day. Any other festival moves its one date row (`occurrence.bulk_shift`), because `series.upsert` leaves a live date row on the old day. The server shifts the pass days in both cases; no pass day is ever sent.
- Programme saves send every row as it was read with only the edit applied, against the version read.
- The first day cannot be removed (button off, with the reason). A removed middle day leaves the other days on their own dates.
- Type row: on main there is no control that changes an event's type to or from a festival, and this PR adds none.
- An admin's festival page no longer has the status button (pause, cancel, end). `/events/:id/all` still opens the old page.
- `editorGate.test.tsx` gained one mock line (the gate now asks whether the viewer is an admin); its assertions are unchanged.
- Size: 17 files against the brief's 14. Redos: 2 (layout, unused exports). Minutes: not measured.

## Verified on real data
- Shapes surveyed: read-only counts on production. 17 festivals (draft, live, ended, archived; 0 to 6 days; 0 to 17 passes; one with no stored first day), 50 passes with their key names and price types, every section and session kind in use.
- Checks run: 27 new tests, typecheck, check:dancer-area-isolation, check:mojibake and check:onboarding-write-doors are green. Unit suite: did not finish. Already red on main: check:rpc-typing, check:p3-refusal-reasons (cannot run), lint:architecture (51 findings, none in these files).
- NOT verified: at 320x640 the walk could not tap "Create draft" on the new-festival form. No real save was sent to a server. Still to do: /code-review, check:images strict and the remaining CI steps.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: all 34 drawn states with made-up data through the real admin page. Nothing spills sideways at either size. 33 of 34 show the drawn words at 390x844; loading shows the app's standard screen instead.
- Not verified: "Create draft" at 320x640 (tap failed, so the saving and no-signal states were not seen there); scrolling the festival page clear of the fixed Share bar; a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAuFnFAg3E8dnTukHQ
