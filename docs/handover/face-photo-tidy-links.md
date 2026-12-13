# Handover: face-photo tidy C (one holdProps helper)
Done: `src/lib/holdProps.ts` (new, shared; `holdProps(hold, { tabIndex })`); used in LineupList (tabIndex: true, as before), AboutYouScreen, SelfSignupPage, FinishProfile (no tabIndex, rendered attrs unchanged).
Left: nothing in scope. Owner: open PR from this branch (no gh here).
Verified: 29 vitest files / 421 tests pass (areas, self-signup, claim-link, AvatarUpload.busy, FinishProfile*, SurnameSwitch); tsc -p tsconfig.app.json: 0 errors in branch files; check:mojibake clean.
Not verified: lint chain has 6 red links, all in untouched files (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid); no 390x844 browser walk; no PR opened (gh unavailable).
