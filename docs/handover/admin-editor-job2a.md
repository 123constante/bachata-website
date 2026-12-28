<!-- PR body for #3844, ready to paste. The cloud worker had plain git only, so it could not set the PR description itself. -->
Dates panel beside the organiser editor, and working tools in All dates. No new flag, no database change.

- **Dates panel** (new): a left column from 900px, a strip of chips on a phone. Whole event, each coming date with its tag and booked count, All dates.
- **All dates opens on a live weekly event** (live bug): from the panel and from a new button under the date.
- **Find a date, running-out warning, Running since, Select to cancel.** One date sends `occurrence.cancel`; several send one `occurrence.bulk_cancel` on the event at its version. The booked count (tickets + going + guest list) is shown first.
- **Hand-added dates survive a rule save**: a date taken off and later added back by hand was read as "skipped", so the next save took it off again.
- `scripts/onboarding-write-doors.json`: the bulk cancel RPC is listed as a gated door. The live function body calls the onboarding gate (read 2026-12-28).

Left out on purpose:
- The drawing's "More options" (every 2 weeks, other days, stop after N) in When is it?: the brief says no new features and asks only for the hand-added fix there. So WhenIsItSheet.tsx and whenIsIt.css are unchanged.
- Move several and Put all back, as the brief says. Put back stays where it already works: on the night's own page, and in When is it?.
- The low-dates warning needs a complete list (brief rule), so an event with over 100 dates in all (1 live event today) never shows it.

Preview: not known to the worker (no GitHub API access); use the Vercel link on this PR.

## Verified on real data
- Shapes surveyed: read-only counts of every recurring and course event on prod by status, rule (weekly, monthly, custom, none), coming dates (0, 1-3, 4-20, 21-100), cancelled, past, hand-added and over 100 dates. The live bulk cancel function body was read too.
- Checks run: 33 new tests covering live, ended, archived, custom-rule, no-dates, cancelled, hand-added and over-100 shapes. Four of the behaviours were broken on purpose and the tests failed each time. Full unit suite, typecheck, knip, dancer-area-isolation, mojibake, onboarding-write-doors.
- NOT verified: no command was sent to the live server. rpc-typing, p3-refusal-reasons and 7 lint links are red on main as well, so they are not green here. The live contract tests and integrityCouldNotRun cannot pass in the cloud sandbox and fail on main there too.

## Phone QA
- Sizes checked: 390x844, 320x640 and 1280x800, in Chromium on the repo's event test page with made-up data. Nothing spills sideways.
- Walked: event page, All dates, Select, two dates ticked, the cancel reason sheet.
- Not verified: a real phone, a signed-in account, the admin bar together with the panel, and the sent state in a browser (tests only).

Time: about 28 minutes. Redos: 3 (test rule shape, onboarding door list, contributor buttons found in code review).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEgXgNf3FsYKoo23NZ
