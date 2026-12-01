# Person template S1a handover

Done: `template/tokens.ts`, `template/model.ts` (teacher card real, DJ/dancer `pending`), `template/__tests__/model.test.ts` (15 tests, ARC Situations), `flags.personTemplate` (OFF), ARC copied unchanged to `docs/person-page/ARC.md`. No view, route, middleware or migration.
Next: S1b views + teacher wiring. Model `levels` field name is a guess (teacher RPC field not confirmed); `cancelled`/`status` on classes are optional inputs because `useProfileProgramAppearances` rows carry no cancelled flag yet -- S1b must confirm both against the RPC.
tsc (tsconfig.app.json): 0 errors in branch files. Lint chain: 4 links red on untouched files (check:no-social-word, lint:architecture, check:rpc-typing, check:onboarding-write-doors).
Not verified: pre-ship, PR checks, any screen.
