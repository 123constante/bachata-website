# Handover: claim anyone, a confirmed role set survives a reload

Ticket: dt_db2b797bdeef. Brief: `brief/claim-anyone-roles:docs/briefs/claim-anyone-roles.md` (v2, sha 7be1838). Fix-of #3354.
Branch: `claude/claim-anyone-roles`. Fix commit 0ed1607. Not merged.

## Done
- `ClaimRoleChoice` gains `roles` (the set shown on Continue). `confirmClaimRoles`, `confirmedClaimRoles` in `src/lib/auth-otp-routing.ts`.
- Fix 1: Continue stores the shown set (`Auth.tsx:327`).
- Fix 2: once confirmed, `applyClaimRoleChoice` returns exactly that set, so neither the first render nor a late, failed or timed-out peek changes it; a confirmed set is never held (`Auth.tsx:255`).
- Fix 3: a tap after Continue updates the stored set (`recordClaimRoleTap`).
- Fix 4: confirmed means a non-empty stored set. A stored confirmation with an empty or missing set (incl. older tabs from before this fix), or unticking every role, shows "What do you do?" again; Send bounces there (`Auth.tsx:365`).
- Switch off: `claimToken` is null, nothing in this path runs; the switch-off tests pass unchanged.

## Inventory: states of the sign-up role ticks (switch on, claim link)
| State | Where | Ticks | Covered by |
|---|---|---|---|
| default (first mount) | Auth.tsx:229, lib `initialClaimSignupRoles` | default + stored taps | lib "switch on: no Teacher", page fix 1 (W2) |
| peek loading | Auth.tsx:243-255 (`rolesHeld`) | Continue and Send held | page "fix 1: ... held until the peek answers" |
| peek answered | Auth.tsx:244, lib `applyClaimRoleChoice` | + profile roles, - unticks | lib DJ-only / all three, page fix 3 (W2) |
| peek failed / timed out (6 s) | Auth.tsx:243 | as they were | lib "peek error", page "peek fails" |
| confirmed (Continue) | Auth.tsx:327, lib `confirmClaimRoles` | stored set | lib + page "fix 1: Continue stores" |
| reloaded after Continue | lib `readClaimRoleChoice`, `applyClaimRoleChoice` | stored set, not held, peek ignored | lib fix 2 (3 peek outcomes), page fix 2 (fail, timeout, late peek) |
| tap after Continue | Auth.tsx:880, lib `recordClaimRoleTap` | stored set follows | lib + page fix 3 |
| emptied / stored empty | lib `readClaimRoleChoice`, `confirmClaimRoles` | role step shown, Continue off | lib + page fix 4 (2 tests) |
Gaps: none left open by this brief. Coverage: 8/8 states.

## Tests against the unfixed code
All 14 new or changed tests failed on main's code (lib: 7 incl. the updated reload test; page: 7). The existing page test
"Send before the peek answers" was rewritten: an old-format `confirmed: true` without a set now correctly shows the roles again.

## Checks
- `npx vitest run src/lib src/pages`: 158 files, 3349 passed, 2 skipped.
- tsc run on 0ed1607: 0 errors in branch files (0 errors overall).
- `npm run check:mojibake`: clean.
- `scripts/prepush-check.mjs` does not exist; checked by hand (no migration, no new entry-point script; PR body labels below).

## Verified on real data
- Shape survey (read-only): `teacher_admin_claim_links_p5` holds 2 links: 1 used, 1 revoked, both dancing-only. No open link in prod, so the
  walk routed the peek to prod-shaped answers (`open` with teaching+dancing; network failure; never answering).
- Browser walk 390x844 (local dev, claim switch on): peek open -> Dancer+Teacher; tap DJ; Continue stores [dancer, teacher, dj];
  reload with the peek failing -> same 3 ticks, Continue enabled; reload with the peek hanging -> same, not held; untick Teacher ->
  stored [dancer, dj]; reload with an open peek offering Teacher -> still Dancer+DJ; untick all + reload -> "What do you do?" with Continue off.

## Not verified
- PR not opened and PR checks not seen: this worker may not use `gh` (refused here). Owner/orchestrator: open the PR with the body below.
- No Vercel preview URL (no Vercel token in this session; "needs owner: Vercel token").
- A real open claim link and a real code send (none open in prod; sending would create an account).
- `/code-review` not run; `npm run pre-ship` not run.

## PR body (draft)
```
Claim anyone: a confirmed role set survives a reload (fix of #3354)

Continue on "What do you do?" stores the shown role set; after a reload it is the ticks whether the peek answers, fails or times out,
later taps update it, and an empty set is never sent. Switch off unchanged.

## Verified on real data
- Shapes surveyed: teacher_admin_claim_links_p5, 2 links (1 used, 1 revoked, both dancing-only, none open); walk used open teaching+dancing, failed and hanging peeks
- Checks run: vitest src/lib src/pages 3349 passed; tsc 0 errors; check:mojibake clean; 14 new tests failed on unfixed code first
- NOT verified: a real open claim link; a real code send; PR checks; /code-review; pre-ship
## Phone QA
- Sizes checked: 390x844 (Playwright, local dev, claim switch on)
- Walked: claim sign-up roles -> Continue -> reload with peek failing, hanging and answering late -> tap after Continue -> untick all
- Not verified: real phone; Vercel preview (needs owner: Vercel token)
```

## Next steps
1. Open the PR from `claude/claim-anyone-roles` with the body above; check both PR-body scripts exit 0.
2. Run `/code-review` (sign-up path, one round) and `npm run pre-ship`.
