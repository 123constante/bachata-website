# Handover: delete account steps (dt_a9a74baaea4d)

Branch `claude/delete-steps-draw`. Everything in the brief is built. The PR body to use is below the line.

- **Do not merge before the database job** (admin branch `claude/delete-why-db`) is applied. Production read 2026-12-31: the step list there has no `delete_why_*` name yet. Before that a reason is refused and swallowed; nothing else breaks.
- tsc run on the last source commit: 0 errors in branch files (`react-router typegen`, then `tsc -p tsconfig.app.json --noEmit`; plain `tsc -p .` checks no file in this repo).
- `scripts/prepush-check.mjs` does not exist here; checked by hand. No SQL, no new entry-point script.
- **The PR (3974) still has the bot's TO FILL body.** `gh pr edit` is refused in this session and `gh api` is ruled out by the ticket. Paste everything below the line into it; both body checkers pass on it.

---

## Summary
Adds three steps before the delete box: why are you leaving (optional), before you go, hide instead (only for a visible profile). Then type DELETE. The view is the approved drawing, moved with `git mv`; the wiring is in `AccountSettings.tsx`. No switch: undo = revert this PR.

**Merge only after the admin database job (`claude/delete-why-db`) is applied.**

## Tap table
| Button | Where it goes |
|---|---|
| Settings: Delete account | Step 1 (keeps `?from=app`) |
| Back, step 1 | Account settings |
| Back or phone Back, steps 2 to 4 | One step back; pick and typed word kept |
| A reason | Selects only |
| Continue deleting, 1 / 2 / 3 | 2 / 3 (or the DELETE step when there is no visible profile) / DELETE step |
| Download my data | Saves a file, stays |
| Hide my profile instead | Confirm sheet |
| Yes, hide it | Hides, "Profile hidden" with Undo |
| Keep it visible | Closes the sheet |
| Undo | Shows the profile again, stays |
| Back to settings | Account settings |
| Delete my account | Signed out, /account/deleted; refused = the reason on the same step |
| Try again (check failed) | Runs the check again |

## Small additions to the drawing
Two test ids; one error line on the blocked screen for a failed Undo; and with the keyboard up the button bar moves up under the field (an iPhone keyboard covered the Delete button; the keyboard spec caught it).

## Choices to know
- A reason is sent when the person goes on from step 1. Picking one and going back to Settings sends nothing.
- A late refusal shows on step 4 only, so Back still reaches the hide offer.
- Back cannot leave step 4 while the delete is running. The delete waits for a hide or Undo still on its way.
- `delete` in any case now works (owner, S5).

## Done sentences
| | Proof |
|---|---|
| D1 | build spec "every step: the way on is on screen", 390x844 and 320x844. On step 2 at 320 the last line needs a scroll; the button does not |
| D2 | "says what happens" (no "are you sure", no "keep my account"); "walks 1 to 4" |
| D3 | "phone Back goes one step each time"; "delete under way ... a failure keeps the word" |
| D4 | "visibility %s: the hide step is skipped"; "hide: hides there and then, Undo shows it again" |
| D5 | "counter %s: delete still signs out"; "hide %s ... the delete still goes on" |
| D6 | "step 2 says what the code does"; wording from the brief, the database functions were not re-read |
| D7 | "ownership offers Delete account, delete screen reads the check" (role x profile table) |
| D8 | 'reason "%s": sent once' (5 reasons); the call carries only step and outcome |

## Build rules
1. Saves: busy lock is `running` (delete) and `pending` (hide). Tests "a slow Undo ..." and "delete under way ...". No version check: both saves set one fixed state.
2. Delete: n/a, the server function is unchanged.
3. Loading, error, offline: "erase check failing ...", "a failed background re-check ...", "hide %s", "no answer (B59)".
4. Shapes: visibility (4) and role x profile tables. A profile with an empty `is_active` (380 in production) reads as visible, as live today. Lists and dates: n/a.
5. Changed words: settings, deleted, restore, privacy and hide sheet, plus tests; "the hide sheet says the same on settings and in the steps".
6. Typed input: kept on Back and on every error. Reload starts at step 1 with an empty box, as the brief asks.
7. Guards: n/a; the funnel contract test goes from 59 to 64 steps.

## Size
Over the brief's 14 files and 900 lines: the drawing's own files, the regenerated snapshot, tests of the old one-page screen and the screenshots make up the difference.

## Preview
The Vercel bot comments the preview link on this PR; this session could not read it.

## Existing tests changed, and why
AccountSettings, AccountSliceB, LegalPages, changeMainDeleteNote, signOutEntryPoints, the today snapshot, and the account-settings, account-delete, restyle-a-walk and keyboard browser specs: the DELETE box is now behind the steps, the settings card is a button instead of a link, the words changed, and `delete` in small letters is accepted.

## Checks per job
| Job | Result here |
|---|---|
| typecheck | tsc 0 errors. `check:rpc-typing`, `check:wallclock-brand` red, same output as main |
| unit-tests | no failure from this PR; the full run was before the last keyboard class change, the account tests after it. See "Checks run" |
| dancer-area isolation, mojibake, integrity, route boundaries | pass |
| knip | pass after dropping one export |
| architecture-guard | `lint:architecture`, `check:images` strict red, same output as main |
| journey grid | red on main too |
| perf-budget | chunk cycles pass; bundle budget, first-load, lazy css cannot give a true result in this sandbox (no prerender data); none names a file of this PR |
| phone-qa build | account-delete build spec 13 of 13 |
| e2e-smoke, phone keyboard | see "Checks run" |

Screenshots of every step: `docs/handover/shots-delete-steps/` (390 and 320 wide).

## Verified on real data
- Shapes surveyed: production, counts only: 308 accounts (0 anonymous); dancer profiles 84 shown, 13 hidden, 380 with an empty visible flag (read as visible). The counter's step list has `delete_view` but no `delete_why_*` yet.
- Checks run: full unit run: 49,444 passed, 22 failed. 17 of the 22 are five contract/integrity files that fail the same way on main in this sandbox. One is ticketList.routes, which fails on main too. The other four (nightsTicketQr, posterNights, w2aWallPages) passed when run again on their own; account-delete build spec 13 of 13; account-settings and restyle-a-walk browser specs, account cases, all pass after two missing test answers were added (delete check, deletion status); phone keyboard spec, delete case, both keyboard kinds; tsc 0 errors; knip, mojibake, dancer-area isolation pass.
- NOT verified: a real delete and restore on a test account (hide first included), because this session may only read the database; the reason counter against the real database; a review by another agent.

## Phone QA
- Sizes checked: 390x844 and 320x844 (production build, Chromium, mocked server)
- Walked: Settings, step 1 to 4, hide, Undo, phone Back through every step, reload on step 3, refused late, delete to /account/deleted
- Not verified: a real phone, Safari, the preview URL (not reachable to this session)
