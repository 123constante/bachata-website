# Handover: several-emails-c2 review fix round 1 (dt_37158eff1859)

Branch `claude/several-emails-c2`, PR #3399. Brief `docs/briefs/BRIEF-several-emails-c2-r1.md` on `brief/several-emails-c2`.
The worker could not edit the PR body (no `gh api` / `gh pr` in this run): paste the INVENTORY and the
Verified / Phone QA blocks below into PR #3399's body, replacing the old ones.

## Done (files: the brief's 3 + this handover)
1. BLOCKER: error card only when there is no data (`q.isError && !q.data`). A failed background refetch keeps the list, the "Removed" line and the open "Change main email" with its typed text.
2. BLOCKER: `distinctMasks()` in `src/lib/signinEmails.ts`. Masks of main + rows are computed together; colliding ones get more leading characters until they differ, the full address if needed. Row, Remove sheet and "Removed" line all use that one text. No collision = `maskEmail` exactly.
3. After `removed` / `not_joined`, the row is dropped from the query data (`setQueryData`) before the sheet closes, then the list is refetched.
4. Component state keyed by user id (`<SignInEmailsFor key={user.id}>`): sheet, "Removed" line, typed text never survive an account change.
5. "Change main email" starts open when `user.new_email` is set.
6. "At 3 the add button goes away." only when `onAdd` is given; without it the line is "Up to 3 emails."
7. "Change main email" link centred (`w-full justify-center`), still 44 px tall. No colour, font or `SheetView` change.

## INVENTORY (states, messages, controls the findings touch; `src/components/account/SignInEmails.tsx`)
| # | Item | Where | Finding | Test |
|---|---|---|---|---|
| 1 | Error card + "Try again", only without data | :72-83 | 1 | fix 1 |
| 2 | List (main + rows) kept on a failed refetch | :72, :97-101 | 1 | fix 1 |
| 3 | "Removed. {text} no longer opens this account." | :118, :133-137 | 1, 2, 4 | fix 1, fix 2, fix 4 |
| 4 | Change main email open + typed text kept | :66, :166-174, :202 | 1, 5 | fix 1, fix 5 |
| 5 | Main row text (`mainLabel`) | :100, :140 | 2 | fix 2 x2 |
| 6 | Added row text (`rowLabels[i]`) | :100, :153 | 2 | fix 2 x2 |
| 7 | Sheet body "{text} will stop opening this account..." | :101, :197 | 2 | fix 2 |
| 8 | `distinctMasks` / `maskWith` | signinEmails.ts:62-97 | 2 | fix 2 x2 |
| 9 | Row dropped from query data before sheet closes | :117-123 | 3 | fix 3 |
| 10 | State keyed by user id (sheet, removed line) | :47-50 | 4 | fix 4 x2 |
| 11 | Change main email starts open on `new_email` | :66 | 5 | fix 5 |
| 12 | Limit line, "At 3..." only with `onAdd` | :175-176 | 6 | states table rows 3-6 |
| 13 | Change main email link centred | :168 | 7 | fix 7 |

Coverage: 13 of 13, 0 GAP.

## Verified on real data
- Shapes surveyed: carried from the C2 run (prod `stsdtacfauprzrdebmzg`, read-only counts): 0 account links, server switch `_account_signin_on_v1()` = false, so every real user gets `disabled` and today's EmailSection. Not re-surveyed this round (no new data path; fixes are client-side).
- Checks run: `SignInEmails.test.tsx` 27 tests green; the 10 new/changed tests (fix 1 to 7) run against the unfixed code first: all 10 red, then green. Full `npm run test:unit`: 40352 passed, 17 failed in 5 files, all environmental and outside this PR (4 live-DB contract files: fetch failed / Invalid API key with no creds; `integrityCouldNotRun`: typescript resolves in the sandbox temp dir). `npx tsc --noEmit -p .` 0 errors in branch files. `npm run check:mojibake` clean. `npm run lint`: red links are the same pre-existing ones on main (onboarding-write-doors raffle/guest-list, social-word, architecture, rpc-typing), none naming these files.
- NOT verified: a real RPC round-trip (server switch off in prod, no links exist). `/code-review` skill round not run (self-review only). Vercel preview not opened (needs owner: Vercel token).

## Phone QA
- Sizes checked: 390x844 (dev server with the fake Supabase, VITE_ENABLE_SEVERAL_EMAILS=true, mocked RPCs)
- Walked: /account/settings with main + 2 added emails whose masks collide (collide@ / colour@ shown as coll•••• / colo••••), limit line without onAdd reads "Up to 3 emails.", Change main email centred 314x44, Remove sheet names colo••••@y.co, remove with the refetch failing: no error card, list kept (1 row), Removed line kept, 1 remove call, no horizontal overflow. Scratch spec not committed (brief file cap).
- Not verified: real device; preview with the switch on.

## Next steps
Paste this into PR #3399's body; owner phone test once the server switch is on; next slice = add flow (`onAdd`).
