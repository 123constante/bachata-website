# Handover: ticket sheet nits (P259)

Done: 4 fixes + tests + INVENTORY.md. tsc run on HEAD before this doc: 0 errors. 3 touched test files: 100 pass.
New close-path tests (3 of 4) fail on unfixed code; the Directions and series-cancelled rows pass on unfixed code (see INVENTORY GAP 1).
Full `npm run test:unit`: 7 files / 21 tests failed, 34343 passed. Not confirmed whether pre-existing: the failures are in dancer-app, account and regression snapshot areas this change does not touch. `npm run lint` chain not completed.
Left: PR NOT opened. `gh pr create` is blocked (GraphQL), `gh api` was denied and the brief forbids it. Owner: open a PR from `claude/ticket-sheet-nits` with title `fix(tickets): ticket sheet review nits (P259)`; body drafted with labels passing both check scripts (see the commit message / ask for body.md text: sections Verified on real data and Phone QA, with browser walk at 390x844 NOT done).
Not verified: 390x844 browser walk, real iPhone, CI job steps, lint chain.
