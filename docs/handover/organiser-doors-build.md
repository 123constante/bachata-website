# Handover: organiser front door, site jobs 1, 1B, 2 and 2B (PR #3571)

Branch `claude/organiser-doors-build`. Briefs: `docs/briefs/organiser-doors-build.md`, `-build1b.md`, `-build2.md` (with its contract page) and `-build2b.md`, each on the `brief/...` branch of the same name.
The switch `VITE_ENABLE_ORGANISER_DOOR` is off. The lead pastes the "PR body" block at the end over the PR text (a worker cannot edit it).

Typecheck (fix batch 4, 906cd1c): `npm run typecheck` passes with 0 errors (9 in `doorModel.ts` before). `setupPayload` narrows the venue with `'lat' in v`; the payload is unchanged. Door unit tests 228 passed, eslint clean on the file. `tsc -p .` compiles nothing here, so it was not used.

Gates (fix batch 4, on 906cd1c): `npm run test:unit` 42,080 passed, 17 failed, the same counts as on 800c04e: 12 in `*.contract.test.ts` files and 5 in `integrityCouldNotRun.test.ts`. Knip (557, baseline 557), dancer-area isolation and mojibake pass.

Full `npm run test:unit` on 800c04e: 42,080 passed, 17 failed, none in branch files: 12 in four `*.contract.test.ts` files (the lineup one shows "Invalid API key" in this sandbox) and 5 in `integrityCouldNotRun.test.ts` (noted earlier as failing on main too).

## Done in job 2B
1. ESLint: no "setState in an effect" error is left in `src/modules/organiser/doors/`, and no disable comment was added. First-open state is now set while rendering; the sent link's answer is handled in a callback.
2. knip: four unused exports dropped (557, baseline 557).
3. Walk: all 17 cases of job 2 at 390x844 and 320x568, held next to the drawn pictures by measuring every text (place, size, weight, colour) against `spec/*.json`. Table below.
4. Switch-off proof. A production build with the switch off (the env of `perf-budget.yml`) has no `ClaimDoor`, `DoorLook` or `DoorPage` chunk, and no built file holds `org-door`, `bc.organiser-door.v1` or `bc.claim-door.v1`. Checked by listing `build/client/assets` and searching `build/client`.
5. CI job steps and the full unit suite: table in the PR body.
6. Read-only production survey (counts only).
7. Fix batch 3: case 37's Resend countdown runs on when the code box is drawn again (Back still starts it fresh; `Door.test.tsx` checksum re-pinned).

## Bugs the walk found
- **The sent link could not be used.** `/claim/:token` sat inside the page-slide wrapper, which traps a full-screen frame: the door was drawn under the site header and its "Email me a code" button lay under the site footer, so a tap did nothing. With the switch on the route now has no wrapper, like `/add-events`. Unit tests could not see this.
- The hero's glow on the public page tinted the white card pink. Fixed.
- In the card's claim and code panels (not drawn) the buttons were small and the texts of mixed sizes. They now use the door's sizes.
- The second line in the venue and "later" rows was about 1px low. It now starts where it is drawn (within 0.5px, tested).

## Walk of cases 08-14 and 35-44
"Matches" = every text in the drawn place, size, weight and colour at 390, to 0.6px. "Fits" = nothing sideways, every control 44px or more.

| Case | 390x844 | 320x568 |
|---|---|---|
| 08 is this you | matches | fits |
| 09 who are you | matches | fits |
| 10 its mistake | matches | fits |
| 11 checking | matches | fits |
| 12 has a manager | matches | fits |
| 13 already asked | matches | fits |
| 14 page is yours | matches | fits |
| 35 sent link | matches; the line is "We set up your page for you." (brief) | fits |
| 36 its code | matches; "Terms" is 6px to the right, the site's shared terms line | fits |
| 37 someone looks after it | matches; "Message us on WhatsApp" is a link; Resend keeps counting down | fits |
| 38 get paid | matches | fits |
| 39 old link | matches | fits |
| 40 wrong link | matches | fits |
| 41 public card, signed out | matches; the card is 5px wider, it keeps the public page's own side margins | fits |
| 42 public card, signed in | matches; as 41 | fits |
| 43 owner's yes or no | matches; the box is 20px narrower inside the admin page, so a long line wraps; heading dark on purpose | fits, scrolls |
| 44 nothing waiting | matches; 20px narrower as 43 | fits |

**Coverage count: 17 of 17 walked at both sizes, 17 match with the small differences named above. GAPs: none.**
Also walked, not drawn: the card's request form, its "We are checking", its claim and code panels, and a refused Approve.
From job 1's list, now measured: the focus ring in case 05 is drawn and tested.

## Left
- Lead: paste the PR body. Then a real phone with the switch on: live email, live link, live upload, live set-up call, Stripe page.
- The ONE review round for saves and routing was not run by this worker.
- `check:lazy-route-css` will want an entry for the door's stylesheet when the switch is turned on in the CI build. An entry now would fail as stale.
- `signin_doorway_read_only` from an UPLOAD still shows "did not upload": `uploadToR2.ts` hides the reason and is not in the brief's file list.
- The site's entrance buttons (done sentence 1) are a later job.

## Decisions (owner can flip)
- **To decide: the words of case 09.** They say "This page lists a different email". On production 47 of 53 live pages list NO email, so for most people that line is not true. The mockup is frozen, so the drawn words stay. A line that is true for both: "We check first, then the page is yours."
- Case 37 for someone already signed in: the same words on a page of their own, because no code was sent to them.
- `not_live` on Send or Ask to join in the door uses the card's words "This page is not open right now."
- "Message us on WhatsApp" on "We are checking" opens WhatsApp and stays there.
- The match check gives up after 8 seconds and the person carries on to the photo.
- An open request replaces the name step, not a set-up already past it.
- Requests to own sit under "Signed in with a different email", requests to help under "Wants to join". The person's name is shown next to the email when there is one.
- The group heading of case 43 is dark, not white on white. The one intended difference.
- The request form on the public card is laid out from case 09; the mockup does not draw it.
- `not_authenticated` and `email_not_proven` both open the email step with the email filled in.
- Signed-in people do not see the door screen on arrival: no page opens the name step, a page opens the organiser home. Back from the name step shows the door.
- Upload buckets: logo in `avatars`, flyer in `events`.
- An expired sign-in answered with another code (`PGRST301`) is not read as signed out (the brief asks for exactly 401 with 42501): it shows the standard line, answers kept.
- "Message us on WhatsApp" inside a red line is a real link.

## Extra files, and why
- `src/components/AnimatedRoutes.tsx` (job 2B, one line): the sent link's wrapper, see "Bugs". Nothing inside `doors/` can undo a parent's transform cleanly.
- `doors/accessWords.ts` (words shared by door, card, link and list), `doors/ClaimDoor.tsx`, `doors/DoorLook.tsx`, `claim-link/claimLinkApi.ts` (job 2).
- `AuthCallback.tsx`, `auth-otp-routing.ts`, `EmailCodeProof.tsx`, `package.json` (jobs 1B and 2).
- The walk spec skips itself in CI while the switch is off there. Cases 41 and 42 are drawn by the server, so they run alone with a small stub; the top of the file says how.

## Words not in the mockup
- Job 1, from the brief: "Add a name." / "Choose your town from the list." / "Add your flyer to continue." / "Type the price as a number, like 8 or 8.50." / "That place is outside the UK. Message us on WhatsApp." / "Is it one of these?" / "No, add mine" / "That is the limit for today. Try again tomorrow, or message us on WhatsApp." / "New pages are closed right now. Message us on WhatsApp." / "You signed in with a second email. Sign in with your main email, then try again."
- Job 1, added: "Enter a valid email, like name@example.com." / "Uploading..." / "Link copied" / "Loading" (screen readers only).
- Job 2, from the brief: "We could not make your page. Message us on WhatsApp." / "We set up your page for you." / "You already help run this page." / "Go to my page" (as a link) / "We said no to this not long ago. Message us on WhatsApp." / "You have too many requests open. Message us on WhatsApp." / "This page is not open right now." / "Someone else owns this page now. Decline this request." / "This one was already answered." / "This person has not confirmed their email." / "This page's team is full."
- Job 2, added: "Approved. They can now edit this page."
- Already on the site, now also here: "Your sign-in ended. Sign in again." / "Please sign in first." / the "payments are not switched on yet" line.
- Job 2B: none.

## PR body (paste over the PR text)

## Organiser front door: the door, the set-up, take-over, sent link and the owner's list (behind a switch, off)

Site jobs 1, 1B, 2 and 2B. Handover: `docs/handover/organiser-doors-build.md`. Everything is behind `organiserDoor` (`VITE_ENABLE_ORGANISER_DOOR`, off; expiry 2027-01-08). Preview: the link in Vercel's own comment on this PR.

- `/add-events` is the door: email code, six short screens, ONE final save. Off: it opens `/start-organiser`. On: `/start-organiser` and `/account/new` open the door.
- After the name, the door checks for a page with that name: take it over, ask to join, or carry on.
- `/claim/<token>` takes the door's look and ends at get paid. The emailed sign-in link comes back to it.
- The public page's "Is this you?" card has the door's look and no longer asks for a dancer profile first.
- The admin "Needs you" list shows open take-over requests with Approve and Decline; the badge counts them.
- A signed-out answer goes back to the email step with everything typed kept.
- Two existing tests changed, on purpose: `Door.test.tsx` pins `EmailCodeProof.tsx` by checksum, re-pinned for a new option that is off by default; `consistency.matrix.test.tsx` bans short day and month names and gets one named exception, because the mockup draws "Tue 12 Jan" in the Date box.

### Coverage count
Done sentences: **8 of 10 proved with a faked server (3 to 10); sentence 2 up to "You're live" only, because the live page needs the live call; sentence 1 (the site's entrance buttons) is a later job.** Drawn cases walked: 44 of 44 at both sizes.

| Sentence | Proved by |
|---|---|
| 2. A new email finishes set-up on a phone | `DoorPage.test.tsx` "signed out: door, email, ONE code", "six steps, one save"; walk |
| 3. No page without a photo and a first event | `DoorPage.test.tsx` "six steps", "uploads fine but the save fails" |
| 4. Never asked for dancer details first | `AuthCallback.door.test.tsx` |
| 5. Birmingham, and a venue not on the list | `DoorPage.test.tsx` "towns"; `venueAdd.hold.test.tsx`; walk |
| 6, 7, 8. Take-over, sent link, the owner's answer | `DoorPage.test.tsx` "is this you?"; `ClaimDoor.test.tsx`; `PublicClaimCard.door.test.tsx`; `needsYouRequests.test.tsx`; walk |
| 9. Typed input is never lost | every failure test of `DoorPage.test.tsx` |
| 10. Existing organisers as before | `routes.test.tsx`; `look.test.ts`; the existing tests with the switch off; the switch-off build |

### Words not in the mockup
Listed in the handover under "Words not in the mockup".

### Checks (run on this branch by the worker; the PR's own CI results were not read)
"Same on main" = run on `main` at cd49ab6 in the same sandbox, same result.

| Job | Result here |
|---|---|
| Typecheck: `npm run typecheck` | pass, 0 errors (fix batch 4) |
| Typecheck: `check:rpc-typing`, `check:wallclock-brand` | red, same lines on main |
| Unit (offline suite, New York time) | 42,043 passed, 6 failed. 5 in `integrityCouldNotRun.test.ts` fail the same on main in this sandbox. 1 in `levelRetired.keeplist.test.tsx` passed when run again on its own |
| Unit: edge timing, hook lint, dancer isolation | pass |
| Knip | pass (557, baseline 557) |
| Integrity: file integrity, legacy tables and RPCs, write doors, image widths, plan hygiene, workflow artifacts, P3 specs, mojibake, entry points, going RPCs | pass |
| Integrity: `lint:architecture` | red on main too. This branch adds lines that read or fake `organiser_id`, the server's own key |
| Integrity: `check:images` (strict) | red on main too, same images |
| Integrity: `check:p3-refusal-reasons` | cannot run, the same on main |
| Perf: build | pass |
| Perf: bundle budget, chunk cycles, lazy-route CSS | red, same findings on main |
| Perf: first-load requests | cannot measure here, the same on main |
| BOM, workflow masking, preview prefixes | pass |
| E2E smoke list | 137 passed, 48 skipped (the door walk among them), 3 failed: two in `ambassador-queue.spec.ts`, one in `dancer-app/photo.spec.ts`. The same 3 fail on main |
| E2E P3 list | 144 passed, 14 failed: 2 in `walk-p3-w4b-onboarding`, 6 in `walk-p3-w4b2-person`, 6 in `walk-p3-w4b2-page`. The same 14 fail on main |
| Door walk, switch on | 37 tests pass (36, and the public card on its own) |
| `gate` (review-label-gate) | waits for the review bot's label; no code change can turn it green |

## Verified on real data
- Shapes surveyed: production, read-only, counts only, 2026-12-23. 53 live organiser pages: all have a town and an address name, 47 list no contact email, 2 have no picture, the longest name is 34 letters. All eight take-over functions exist with the signatures the site calls, none open to signed-out visitors, and the "Needs you" answer carries the new requests key.
- Checks run: the table above, and the walk with a faked server in those shapes.
- NOT verified: no live email, link, upload, set-up, request, answer or Stripe page was used. How many take-over requests are open on production was not read. The PR's own CI results were not read. The review round for saves and routing was not run.

## Phone QA
- Sizes checked: 390x844 and 320x568, Chromium with touch, faked server, switch on.
- Walked: all 44 drawn cases, the add-venue sheet's later steps, and the public card's request, claim and code panels. Each measured for sideways spill and 44px controls; at 390 every text of cases 08-14 and 35-44 held to the drawn place, size and colour. The case-by-case table is in the handover.
- Not verified: a real iPhone or Android; the phone's own date, time and photo pickers; map pictures in the add-venue sheet (the sandbox blocks the map host).

### Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Add your events | email step (signed out) or name step (signed in) | prototype |
| Message us on WhatsApp | WhatsApp get-listed link in a new tab | prototype |
| Already have a page? Sign in | email step, then name step or organiser home | prototype |
| Email me a code | code step (one code per email) | prototype |
| Next (five steps) | the next step, after the phone's own check | prototype |
| Yes, this is me / No, mine is different | who are you / back to the name | prototype |
| Send / Ask to join | ONE request, then "We are checking" | prototype |
| Go to my page | ONE claim, then the "later" screen | prototype |
| + Add a venue | add-venue sheet in hold mode | prototype |
| Make my page live | ONE `organiser_setup_v1` call, then "You're live" | prototype |
| Change the name | name step | prototype |
| Share / See my page / Go to my home | share sheet or copy / `/organisers/<slug>` / the "later" screen | prototype |
| Later rows | you-page, add a helper, finish-profile, get paid (ticketing on only) | prototype |
| Connect Stripe / Not now | Stripe's own page / organiser home | prototype |
| Sign in to claim (public card) | sign-in, then back to the card | OLD |
| Approve / Decline (owner's list) | ONE answer, then the list is read again | prototype |
| Open the page (owner's list) | the public page | OLD |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCVh1RyfUwPP1gcMYg
