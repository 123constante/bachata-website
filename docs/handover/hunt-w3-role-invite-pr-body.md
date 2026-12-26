## Summary
- **B68:** after a raffle role tap, "Saved" shows only when the server replies `saved: true`. `saved: false` shows the stored role and "Try again in a few minutes". No `saved` key shows "We can't check your choice from here."
- **B68, found in review:** a role reply that lands after the dialog closes no longer shows on the next person's entry.
- **B89:** a new link per tap and the "This link works for one person." line were already on main (#3743). This PR closes two gaps left there:
  - A fast double tap could still use up two links. It now makes one.
  - The "10 links waiting" line told the owner to "Use one you already sent", which hands one person's link to someone else. It now says to wait until one is used or expires.
- "Link copied" now clears on the next tap, so it cannot sit beside a failure line.

`invite_id` is still not read: nothing on screen needs it without the close-link button, which the brief leaves out.

Existing test changed: the role-tap mocks answered `{ ok: true }` and expected "Saved". The live function sends `saved: true` for a save, so the mocks now do too. No assertion was removed or loosened.

## Verified on real data
- Shapes surveyed: read-only on prod, counts only. Both live function bodies read. raffle_pool active rows by role and session: no role 526 without a session and 32 with one; Follower 20, Leader 16 and Lead and Follow 2 with a session; Leader 2 without one. Every stored role is one the dialog maps. organiser_invites: no manager link invite exists yet, so the 10-link limit has not been met on prod.
- Checks run: new tests failed on the unfixed code first, except the two-copies test, which already passed on main. Role-tap, team and event-page modal tests pass (253). tsc 0 errors. Knip, dancer-area isolation, mojibake, integrity and legacy-tables pass. Full unit suite: 44570 passed, 17 failed, all in 4 database contract test files and tests/integrityCouldNotRun.test.ts, none touched here; it ran before the last two small changes, after which only the 253 tests were re-run. lint:architecture, rpc-typing, wallclock-brand and check:images are red with identical output on main.
- NOT verified: a real role save or a real link on prod (both are writes); the 17 failing unit tests were not re-run on main; the rest of the lint chain and the e2e and phone suites were not run locally.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways scroll at either.
- Walked: with faked server replies in Chromium. /raffles: enter, then all three role replies plus "nothing stored". Team, Add someone: double tap on Copy, a second Copy with a different link, then the 10-link refusal with the typed name kept.
- Not verified: a real phone, WhatsApp opening for real, the Vercel preview.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDeVrQcyTUgf9s8zVn
