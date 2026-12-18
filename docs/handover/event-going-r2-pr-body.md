## Verified on real data
- Shapes surveyed: none read from prod this run; fixtures only (ticket shapes in ticketLeadPage.matrix, viewer states in rsvpBlock).
- Checks run: vitest for ticketLeadPage.matrix (38), rsvpBlock (20), eventRsvp.today (44) green; npm run typecheck 0 errors; check:mojibake clean.
- NOT verified: full unit suite (5 files red, none from this work: 4 DB contract tests and integrityCouldNotRun, which cannot resolve typescript in the sandbox); lint, knip, pre-ship; screen-check; prod-shaped data.
## Phone QA
- Sizes checked: none yet (390x844 not walked).
- Walked: nothing in a browser this run.
- Not verified: layout at 320/390/768/1280, share icon position, long venue name wrap.
