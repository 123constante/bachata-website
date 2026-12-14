# ev-sessions match, round 2 (website#3193)

Size: 3 files, 30 lines
Design: frozen night-timeline pictures, cases ev-s-add-performance and ev-s-edit-class-invites (flag organiserMatchEventPage).

Work on branch `claude/ev-sessions-fixtures-a` (head 2eec9a676 or later). Never run `gh api`. Skip INVENTORY.md and any other extras.

1. `src/modules/organiser/p3/v2/PeopleGroup.tsx`: under the match look, when the group is read-only (`role === null`), the hint line ("The team adds performers.") uses `className="ses-why"` (the same style as the "This changes <day> only." line) instead of `hint`. Flag off: unchanged.
2. `src/modules/organiser/p3/r4/__fixtures__/eventSessionFixture.ts`: in case `ev-s-edit-class-invites` only, James is not a stored person of `fx-it-imp` (same reason as Marco: a pending or expired invite adds no person). Strip James from the programme cache and from the workspace rows, the same way `noMarco` does. The sheet must then list James once (Link expired, Resend, Remove), and the timeline still shows the James "Expired" pill.
3. Add one test for each to `v2/__tests__/sessionsMatch.test.tsx` or the fixture test: they must fail on the old code.

Checks: `npx vitest run src/modules/organiser`, `npx tsc --noEmit -p .` (0 errors), `npm run check:mojibake`. Push once; report head SHA.
