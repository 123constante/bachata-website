# Handover: organiser front door, site job 2, PARTIAL (PR #3571)

Branch `claude/organiser-doors-build`, code at `430506a`. Brief: `docs/briefs/organiser-doors-build2.md` and its contract page on branch `brief/organiser-doors-build2`.
Stopped at the repo's 30% context gate. **All five parts are written, with unit tests. The browser walk, the CI job steps, the review round and the new PR body are NOT done.**
The switch `VITE_ENABLE_ORGANISER_DOOR` is still off. The job 1 and 1B handover is kept below; its PR body is the old one.

tsc run on 430506a: 0 errors in branch files.

## Done
| Part | What | Proved by |
|---|---|---|
| 1 | Proof on reload (`again` in the stored answers: only a typed code or a NEWER sign-in that proved the mailbox ends it), no-signal lines for town and venue, five "not made" refusals, sign-in claim after the code, focus stays in the code box, second-line offset | `DoorPage.test.tsx` "uploads and resume"; the focus ring and the 1px are not measured in a browser |
| 2 | Cases 08 to 14 in the door | `DoorPage.test.tsx` "is this you?"; `accessWords.test.ts` (refusal table) |
| 3 | `/claim/:token`: `doors/ClaimDoor.tsx`, cases 35 to 40; emailed link comes back to it | `ClaimDoor.test.tsx`; `AuthCallback.door.test.tsx` "a sent page link and a page to claim" |
| 4 | Public card, cases 41 and 42; `claim=1` needs no dancer profile | `PublicClaimCard.door.test.tsx`; `AuthCallback.door.test.tsx` |
| 5 | Owner's list, cases 43 and 44, and the badge | `needsYouRequests.test.tsx` |

Trace for part 3 item 5: it WAS broken. A new account coming from a sent link got the dancer questions first. `isOrganiserTakeoverReturnTo` (accountRouting) now covers `/claim/<64 hex>` and `/organisers/...?claim=1` while the switch is on; `AuthCallback.tsx` and `auth-otp-routing.ts` use it.

Coverage of done sentences: 6, 7 and 8 proved with a faked server only (tests above). 1 is not proved: the site's entrance buttons are a later job.

Test runs: `doors`, `claim-link`, `admin-organisers`, `organiser/shared`, `organiser/home`, AuthCallback, OrganiserProfile and `src/lib` test files passed on their last run. The full unit suite was not run.

## Left, in this order
1. Walk at 390x844 and 320x568 with the switch on: add cases 08 to 14 and 35 to 44 to `tests/e2e/walk-organiser-doors.spec.ts`, hold each next to `prototype/organiser-doors/spec/*.png` (branch `claude/organiser-doors`), check nothing spills sideways. Look hard at: the card on the dark public page, the claim and code panels inside it, the white list panel inside the admin page, the second line in rows (21-23, 34: `small` should start at y 230), the focus ring in 05.
2. Switch-off proof. Existing tests run with the switch off and pass. Missing: a build with it off that shows no `ClaimDoor`, `DoorLook` or `look.css` chunk.
3. ESLint: three new "setState in an effect" errors to clear (`ClaimDoor.tsx` 90, `DoorPage.tsx` 95 and 125). The ship ratchet may refuse them.
4. knip could not be measured here (`@cloudflare/vite-plugin` is not installed). Run `npm ci --ignore-scripts`, then `node scripts/check-knip.mjs`. Likely hits: exports in `accessWords.ts` that only tests use.
5. Every CI job step that applies, the full unit suite, and the ONE review round (saves and routing).
6. Read-only shape survey on production (none was run in this job).
7. The new PR body (below is only the old one), with the tap table and the CI table.

## Decisions (owner can flip)
- Case 37 for someone already signed in: the same words on a page of their own. The drawing puts them under a code box, but no code was sent to them.
- `not_live` on Send or Ask to join in the door uses the card's words "This page is not open right now."
- "Message us on WhatsApp" on "We are checking" opens WhatsApp and stays there.
- The match check gives up after 8 seconds and the person carries on to the photo.
- An open request replaces the name step, not a set-up already past it.
- Requests to own sit under "Signed in with a different email", requests to help under "Wants to join" (today's own headings). The person's name is shown next to the email when there is one.
- One intended difference from the drawing: the group heading of case 43 is dark, not white on white.
- The request form on the public card is laid out from case 09; the mockup does not draw it.

## Extra files
`doors/accessWords.ts` (words shared by door, card, link and list, small so the public page does not load the door), `doors/ClaimDoor.tsx`, `doors/DoorLook.tsx` (loads look.css only with the switch on), `claim-link/claimLinkApi.ts` (reads the 401 with 42501).

## Words not in the mockup (job 2)
- From the brief: "We could not make your page. Message us on WhatsApp." / "We set up your page for you." / "You already help run this page." / "Go to my page" (as a link) / "We said no to this not long ago. Message us on WhatsApp." / "You have too many requests open. Message us on WhatsApp." / "This page is not open right now." / "Someone else owns this page now. Decline this request." / "This one was already answered." / "This person has not confirmed their email." / "This page's team is full."
- Added by the worker: "Approved. They can now edit this page."
- Already on the site, now also here: "Your sign-in ended. Sign in again.", "Please sign in first.", the "payments are not switched on yet" line.

## Not verified
No browser was opened. No live call, email, link or Stripe page was used. Production was not read. CI results on the PR were not read.

---

# Handover: organiser front door, site jobs 1 and 1B (PR #3571)

Branch `claude/organiser-doors-build`. Briefs: `docs/briefs/organiser-doors-build.md` on `brief/organiser-doors-build` and
`docs/briefs/organiser-doors-build1b.md` on `brief/organiser-doors-build1b`. The switch `VITE_ENABLE_ORGANISER_DOOR` is off.
The lead pastes the "PR body" block at the end of this file over the PR text (a worker cannot edit it).

## Done in job 1B
1. Every "Tests required" line of the job 1 brief has a test (table in the PR body).
2. Signed-out rule. HTTP 401 with code `42501` is read as signed out, and only that pair (`isSignedOutAnswer`). It covers the final save,
   the venue list and the nearby check. Uploads go through the upload function, not PostgREST: there the sign is its HTTP 401.
   All go to the email step, keep every answer and both links, and return to the same step after the code.
3. Emailed link. `/add-events` is a task address (`auth-otp-routing.ts`), and `AuthCallback.tsx` neither arms the finish-profile
   hop nor opens the dancer questions for it. Every other address is unchanged (tested).
4. knip, hook lint and three unit failures fixed. The `gate` check waits for the review bot's label, not for code. See "Checks" in the PR body for what is red on main too.
5. `prototype/organiser-doors` removed from this branch. It stays on `claude/organiser-doors` (PR #3570). Nothing imported it.
6. Walk of the 12 screens and the add-venue sheet at 390x844 and 320x568, held next to the drawn pictures.

## Bugs the tests and the walk found, all fixed
- A signed-in dancer opened on the door screen, not on the name step.
- `org_pay` was never counted.
- A code that could not be sent was remembered as sent and counted as `org_email`; a reload then showed a code box for a code nobody got.
- The emailed link was not counted as `org_code`.
- The text typed in the venue search was lost on a reload.
- Venue and "later" rows were 4px shorter than drawn.
- The add-venue sheet's text buttons were 40px high and orange inside the door. Now 44px and the door's dark brown, only under `.org-door`.
- "No venue called ..." stayed on screen after the new venue was added.

tsc run on the final code: 0 errors in branch files.

## Left
- Owner or lead: paste the PR body; walk it on a real phone with the switch on (live upload, live set-up call, the phone's own date and time pickers).
- `signin_doorway_read_only` from an UPLOAD still shows "did not upload": `uploadToR2.ts` hides the reason and is not in the brief's file list.
  From the save it works, answered or raised.
- When the switch is turned on in the CI build, `check:lazy-route-css` will meet the door's stylesheet and want one entry in its list. While the switch is
  off the door is not in the build, and an entry would itself fail as stale. So no entry was added.
- `lint:architecture` counts 4 new lines that read `organiser_id` (the set-up answer's own key), on top of 30 already on main. The fix is an entry in that script's
  list, which the brief does not allow.
- Job 2 screens and the site's entrance buttons.

## Decisions (owner can flip)
- `not_authenticated` and `email_not_proven` both open the email step with the email filled in. Job 1 jumped straight to the code for a signed-in person.
- Signed-in people do not see the door screen on arrival: no page opens the name step, a page opens the organiser home. Back from the name step shows the door.
- Upload buckets: logo in `avatars`, flyer in `events`. The page photo editor and the flyer editor use stores that need an existing page or event.
- An expired sign-in answered with another code (`PGRST301`) is not read as signed out: the brief asks for exactly 401 with 42501. It shows the standard "Something went wrong" line, answers kept.
- "Message us on WhatsApp" inside a red line is a real link.
- `tests/e2e/walk-organiser-doors.spec.ts` (extra file) is the 390 and 320 test. It is in the `test:e2e` list in `package.json` (extra file; every spec must be in a list), but it SKIPS itself in CI while the switch is off there. Setting `VITE_ENABLE_ORGANISER_DOOR` in `e2e-smoke.yml` turns it on.

## PR body (paste over the PR text)

## Organiser front door, site jobs 1 and 1B: the door and the set-up (behind a switch, off)

Briefs: `docs/briefs/organiser-doors-build.md` (branch `brief/organiser-doors-build`) and `docs/briefs/organiser-doors-build1b.md` (branch `brief/organiser-doors-build1b`). Handover: `docs/handover/organiser-doors-build.md`.

- `/add-events` is the door behind `organiserDoor` (`VITE_ENABLE_ORGANISER_DOOR`, off; expiry 2027-01-08). Off: `/add-events` opens `/start-organiser`. On: `/start-organiser` and `/account/new` open the door.
- `src/modules/organiser/doors/`: page, 12 screens, scoped look, pure rules with ONE refusal table, the calls.
- `VenueAddSheet` has a hold mode and `EmailCodeProof` an "already sent" option, both off by default.
- The emailed sign-in link lands back on the door. A signed-out save, venue check or upload goes back to the email step with everything kept.
- Extra files outside the job 1 list: `AuthCallback.tsx` and `auth-otp-routing.ts` (job 1B), `EmailCodeProof.tsx` (a reload on the code step must not send a second code), the walk spec and its entry in `package.json` (it skips itself in CI while the switch is off there).
- Two existing tests changed, on purpose: `Door.test.tsx` pins `EmailCodeProof.tsx` by checksum, re-pinned for the new option that is off by default; `consistency.matrix.test.tsx` bans short day and month names, and gets one named exception because the approved mockup draws "Tue 12 Jan" in the Date box.

### Coverage count
Done sentences this job owns: **5 of 6 proved with a faked server (3, 4, 5, 9, 10); sentence 2 proved with a faked server only up to "You're live"**, because the live page and event need the live call.

| Sentence | Proved by |
|---|---|
| 2. A new email finishes set-up on a phone | `DoorPage.test.tsx` "signed out: door, email, ONE code" and "six steps, one save"; walk at 390x844 |
| 3. No page without a photo and a published first event | `DoorPage.test.tsx` "six steps" (nothing sent before the last tap), "uploads fine but the save fails"; the all-or-nothing rule itself is the database's |
| 4. Never asked for dancer details first | `AuthCallback.door.test.tsx` "a new account ... the door, no hop armed" |
| 5. Birmingham, and a venue not on the list | `DoorPage.test.tsx` "towns", "the nearby check in the add-venue sheet"; `venueAdd.hold.test.tsx`; walk (Birmingham) |
| 9. Typed input is never lost | asserted in every failure test of `DoorPage.test.tsx` |
| 10. Existing organisers as before | `DoorPage.test.tsx` "a person with a page goes to the organiser home"; `routes.test.tsx` switch off; `look.test.ts`; `venueAdd.hold.test.tsx` "without the prop" |

Failure list: tested here are double tap, name taken, code email not arriving, upload fine but save fails, retry after a lost reply, date passes, another account on the phone. The rest (link opened twice, requests, approvals) is job 2; two people adding the same venue is the "venue nearby" test.

| Tests required | Test |
|---|---|
| Every refusal gives a step and a line | `doorModel.test.ts` "refusals: one table" |
| Double tap; lost reply; replay | `DoorPage.test.tsx` "the final save" |
| Name taken; upload fine, save fails; date passes | `DoorPage.test.tsx` "the final save" |
| Resume per step; another account; storage cleared | `DoorPage.test.tsx` "uploads and resume"; `doorModel.test.ts` |
| Dancer skips email; page owner goes home | `DoorPage.test.tsx` "who sees what" |
| UK towns only; unknown town | `DoorPage.test.tsx` "towns" |
| Switch off and on | `routes.test.tsx` (the real route table) |
| Hold mode makes no create call; default unchanged | `venueAdd.hold.test.tsx` |
| Funnel list equals the fixture | `trackAuthStep.contract.test.ts` |
| Nothing spills at 390 and 320 | `tests/e2e/walk-organiser-doors.spec.ts` |

### Words not in the mockup
- From the brief: "Add a name." / "Choose your town from the list." / "Add your flyer to continue." / "Type the price as a number, like 8 or 8.50." / "That place is outside the UK. Message us on WhatsApp." / "Is it one of these?" / "No, add mine" / "That is the limit for today. Try again tomorrow, or message us on WhatsApp." / "New pages are closed right now. Message us on WhatsApp." / "You signed in with a second email. Sign in with your main email, then try again."
- Added: "Enter a valid email, like name@example.com." (the sign-in page's words), "Uploading..." (in the picture box), "Link copied" (on Share where the phone has no share sheet), "Loading" (screen readers only).

### Checks (run on this branch; CI results were not read by the worker)
| Job | Result here |
|---|---|
| Typecheck (`tsc --noEmit -p .`) | 0 errors |
| Unit (offline suite, 41,943 tests) | first full run: 3 failures from this branch, fixed and re-run in their own files; 5 in `integrityCouldNotRun.test.ts` fail the same on main in this sandbox. The full suite was not run again after the fix |
| Unit: hook lint | pass |
| Knip | pass (557, baseline 557); was 3 over |
| Integrity: file integrity, legacy tables, legacy RPCs, write doors, image widths, mojibake, entry points, going RPCs, P3 specs, dancer isolation | pass |
| Integrity: `lint:architecture` | red on main too; this branch adds 4 lines that read `organiser_id` |
| Integrity: `check:images` (strict) | red on main too, same `<img>` in `VenueAddSheet.tsx` |
| Integrity: `check:p3-refusal-reasons` | cannot run, the same on main |
| Typecheck job: `check:rpc-typing` | red on main too, same lines |
| Typecheck job: `check:wallclock-brand` | red on main too, same two lines in `BachataWeekend.tsx` |
| Perf: build | pass |
| Perf: bundle budget, chunk cycles, lazy-route CSS, first-load requests | red or cannot measure, the same on main |
| `gate` (review-label-gate) | needs the review bot's `review-passed` label on the head commit; no code change can turn it green |
| E2E smoke | not run, except the new walk (20 tests, switch on: pass) |

## Verified on real data
- Shapes surveyed: production, read-only, by job 1: the three functions exist with the contract's signatures; the set-up function carries every refusal reason and detail in the table test; the funnel list matches the pinned fixture. Job 1B ran no new production query; its fakes copy those shapes, including a long venue name, a venue without a neighbourhood, towns outside the UK, and the signed-out answer given in the brief (401 with 42501).
- Checks run: see the table above. The emailed-link and signed-out tests were also run against the code before the change.
- NOT verified: the live upload and the live set-up call were not run. The real email and its link were not opened. The signed-out answer was not re-read from production by this job. CI results on the PR were not read.

## Phone QA
- Sizes checked: 390x844 and 320x568, Chromium with touch, faked server, switch on.
- Walked: all 12 screens and the add-venue sheet, 33 states at each size, each measured for sideways spill and 44px controls, and held next to the drawn pictures 01-07 and 15-34 (table below).
- Not verified: a real iPhone or Android; the phone's own date, time and photo pickers; map pictures in the sheet (the sandbox blocks the map host).

| Screen (drawn case) | 390x844 | 320 wide |
|---|---|---|
| Door (01) | matches | fits |
| WhatsApp hand-off (02) | matches | fits |
| Email (03) | matches | fits |
| Code, wrong code (04, 05) | matches | fits |
| Name, mistakes (06, 07) | matches; WhatsApp words are a link | fits |
| Photo: empty, needed, chosen, failed (15-18) | matches | fits |
| First event, mistakes (19, 20) | matches; a tap on a box reaches the phone's picker | fits |
| Venue: list, needed, picked, no match (21-24) | row height fixed, now matches | fits, long name wraps |
| Add-venue sheet (25 and its later steps) | first step matches; buttons fixed to 44px and one colour | fits, scrolls |
| Flyer: empty, chosen, failed (26-28) | matches | fits |
| Pay: price, ticket link, free, mistakes (29-32) | matches; lines show one at a time | fits, scrolls |
| Live (33) | matches | fits |
| Later (34) | row height fixed, now matches | fits |

### Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Add your events | email step (signed out) or name step (signed in) | prototype |
| Message us on WhatsApp | WhatsApp get-listed link in a new tab, then the hand-off screen | prototype |
| Already have a page? Sign in | email step, then name step or organiser home | prototype |
| Email me a code | code step (one code per email) | prototype |
| Next (five steps) | the next step, after the phone's own check | prototype |
| + Add a venue | add-venue sheet in hold mode | prototype |
| Make my page live | ONE `organiser_setup_v1` call, then "You're live" | prototype |
| Change the name | name step | prototype |
| Share / See my page / Go to my home | share sheet or copy / `/organisers/<slug>` / the "later" screen | prototype |
| Later rows | P3 you-page, add a helper, finish-profile, get-paid (ticketing on only) | prototype |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDsu1zwMekXygkun25
