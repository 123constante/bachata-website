# Brief: front door for organisers, site job 2 (take-over, sent link, public card, owner's list)
Brief-version: 2
Branch: claude/organiser-doors-build
Lane: careful, Opus. Repo 123constante/bachata-website. Same branch and same PR (#3571) as site jobs 1 and 1B.
Size: 15 files, 1500 lines
Design: https://claude.ai/artifact/CSwX1zt1D7oHvgsgvAqmVy (owner said "Build this" 2026-12-22; the mockup is FROZEN). Source and spec: branch claude/organiser-doors, folder prototype/organiser-doors/.

Read with git, never with `gh api`:

    git fetch origin claude/organiser-doors-build claude/organiser-doors brief/organiser-doors-build brief/organiser-doors-build2
    git show origin/brief/organiser-doors-build2:docs/briefs/organiser-doors-build2.md
    git show origin/brief/organiser-doors-build2:docs/briefs/organiser-doors-build2-contract.md
    git show origin/brief/organiser-doors-build:docs/briefs/organiser-doors-build.md
    git show origin/claude/organiser-doors-build:docs/handover/organiser-doors-build.md

The job 1 brief stays in force for the look rules, the switch, the signed-out rule (401 with code 42501) and "Do NOT touch", except where this page says otherwise. The contract page is the server's exact shape; where this page and the contract differ, the contract wins.

## Inventory first
Read prototype/organiser-doors/INVENTORY.md and CHECKLIST.md (git show; do NOT check the folder into this branch). Put a coverage count in the handover: how many of done sentences 1, 6, 7 and 8 are proved, and by which test. Check every line number on this page by grep before relying on it.

## Goal
Everything the drawn cases 08-14 and 35-44 show works on the real server: a person whose page may already exist is recognised and can take it over or ask to join, a sent link ends at get paid, the public page card and the owner's yes or no list answer requests.

## What main lacks
- extends: "Is this you?", who are you, checking, has a manager, page is yours, after the name step of the door. -- src/modules/organiser/doors/DoorPage.tsx
- extends: the sent link and old link screens in the door look, then get paid. -- src/modules/organiser/claim-link/ClaimLinkPage.tsx
- extends: the public page claim card without the dancer-profile bounce. -- src/modules/organiser/shared/components/PublicClaimCard.tsx
- extends: open take-over requests with Approve and Decline on the owner's list. -- src/modules/admin-organisers/NeedsYou.tsx

## Files
- src/modules/organiser/doors/ (DoorPage.tsx, screens.tsx, doorModel.ts, doorApi.ts, look.css, tests)
- src/modules/organiser/claim-link/ClaimLinkPage.tsx and claimLinkModel.ts
- src/modules/organiser/shared/components/PublicClaimCard.tsx
- src/modules/organiser/shared/selfServeApi.ts
- src/modules/admin-organisers/NeedsYou.tsx, frontDoorApi.ts, useNeedsYouCount.ts
- src/lib/accountRouting.ts
- src/pages/AuthCallback.tsx and src/lib/auth-otp-routing.ts (only if part 2 item 6 proves it is needed)
- docs/handover/organiser-doors-build.md
Tests next to these are allowed. Another file is allowed only if the work cannot be done without it; say why in the handover.

Everything new is behind the existing `organiserDoor` switch. With the switch off the sent link page, the public card and the owner's list look and behave exactly as on main; prove each with a test.

## What to build, in this order. Commit and push after each part.
Build each screen from prototype/organiser-doors/spec/<case>.json and .png, keeping markup, class names, sizes, colours and words.

### Part 1: fixes from the review of jobs 1 and 1B
1. A signed-in person who must prove the email again, and reloads on the code step, is treated as proven (doorModel.ts openStored / justProven, DoorPage.tsx proven): no code box, terms recorded with nothing proven. Fix: stay on the code step until a code or emailed link really proves it, and do not send a second code.
2. A failed town or venue search with no signal shows nothing. Show the standard "Something went wrong" line with the answers kept; Next on the name step must not say "Choose your town from the list." when there is no list.
3. `not_publishable`, `publish_refused`, `not_ready`, `event_refused`, `setup_invalid` get a line that does not promise a retry will work: NEW "We could not make your page. Message us on WhatsApp." `venue_nearby` with an empty list shows the standard line.
4. After the code on the door, run the same sign-in claim the /auth page runs (claimOrganisersAtSignIn in src/lib/claimMyOrganisers.ts) before deciding where the person goes.
5. After a wrong code, the drawn case 05 shows the focus ring on the code box; ours does not.
6. The second line in the venue and "later" rows sits 1px off the drawn cases 21-23 and 34.

### Part 2: the match screens (cases 08-14), inside the door
1. After Next on the name step call `organiser_name_matches_v1(name, town id)`. No match, or the call fails or answers `ok:false`: carry on to the photo step as today (the final save still refuses a taken name). A match: show the first item (the server sorts an email match first).
2. Which screen is decided with `organiser_claim_hints_v1` for that page (the claim rule), not with the match list's `email_match` (it reads a different email): `yours` -> organiser home; `email_matches` or `email_matches_unproven` -> case 14 "page is yours"; `managed`, or `claimed` true -> case 12; else case 08.
3. Case 14: "Go to my page" calls `claim_organiser_v1`, then shows the drawn next screen (as the prototype). Refusals: `organiser_already_claimed` -> case 12; `email_mismatch`, `no_contact_email` -> case 09; `mailbox_unproven` -> the code step; `not_live`, `organiser_not_found` -> carry on to the photo step.
4. Case 08: "Yes, this is me" -> case 09; "No, mine is different" -> back to the name step, and do not ask about that page again for that name.
5. Case 09/10 "Send" and case 12 "Ask to join" call `request_organiser_access_v1` (case 12 sends no message; 09 keeps the 3-letter rule as drawn). Success -> case 11. `request_already_open` -> case 13 (from 12) or case 11 (from 09). A second tap while it runs does nothing. Typed words are never lost on any error.
6. Reload, back and a return visit: the match step and typed words are kept with the other answers; an open request (`list_organiser_access_requests_v1('mine')`) brings back case 11 instead of the name step.
7. WhatsApp buttons open the get-listed link, as on the door screen.

### Part 3: sent link and old link (cases 35-40), then get paid (38), switch on only
1. /claim/:token takes the door look. Signed out: case 35. The mockup shows the page's name there; no server call gives it before sign-in, so the line is NEW "We set up your page for you." Do not invent a call.
2. Case 36 uses the same code step as the door, then redeems as today. A person already signed in still redeems at once (as today).
3. `already_owned` -> case 37. `used`, `revoked`, `expired` -> case 39; a token that is not 64 hex, or `invalid` -> case 40. `rate_limited`, `email_unproven`, `feature_off` and unknown keep today's words and buttons in the new look. A signed-out answer (401 with 42501) -> case 35 with the email kept.
4. After a good redeem: case 38 get paid, unless the page still needs today's about-you step (`about_you_needed`), which stays first and unchanged. "Connect Stripe" reuses the hook in src/modules/organiser/p3/tickets/data.ts (import it, do not copy or edit it); "Not now" and, while `flags.organiserTicketing` is off, the whole screen go to the organiser home.
5. A new account that leaves to read the email and taps the link in it must come back to /claim/<token>, not to finish-profile or the dancer questions. Trace it and test it; change AuthCallback.tsx / auth-otp-routing.ts only if the trace shows it is broken.

### Part 4: public page card (cases 41, 42), switch on only
1. Remove the finish-profile bounce before claim and ask-to-join, and in accountRouting.ts do not treat a `claim=1` return as needing a dancer profile (the server has no such rule).
2. Draw the card as cases 41 and 42 (look.css of the prototype restyles it; keep those rules scoped to the switch). Where the card says the person becomes a manager and not the owner, that is wrong for a page with no owner: use the drawn words.
3. A hint of `email_matches_unproven` (dropped today in selfServeApi.ts) is treated as `email_matches`: claim, then the code if the server answers `mailbox_unproven`.
4. New server refusals have words: see the refusal list.

### Part 5: the owner's yes or no list (cases 43, 44), switch on only
1. The list is the admin "Needs you" tab (NeedsYou.tsx). Today's items keep their call. ADD the open requests from the new key `organiser_access_requests` of `admin_needs_you_v1`, one card each, as case 43. Names, message and email can be null.
2. Approve -> `resolve_organiser_access_request_v1(request_id, 'grant')`; Decline -> the same with 'decline'. Send NO role. Never answer a request with `admin_resolve_claim_v1`. `grant_blocked` disables Approve with its reason in words. One tap locks both buttons of that card until the answer; then the list is read again.
3. The badge count (useNeedsYouCount.ts) includes the open requests.
4. The drawn group heading of case 43 is white on white (invisible). Draw it in the page's dark text colour and name this in the handover as the one intended difference.

## Refusals: words
Words marked NEW are not in the mockup: use exactly these and list them in the handover under "Words not in the mockup".
- `already_member`: NEW "You already help run this page." with NEW "Go to my page".
- `declined_recently`: NEW "We said no to this not long ago. Message us on WhatsApp."
- `request_limit_reached`: NEW "You have too many requests open. Message us on WhatsApp."
- `not_live`, `organiser_not_found` (card): NEW "This page is not open right now."
- `signin_doorway_read_only`: the job 1 line.
- `organiser_claimed_meanwhile` (owner list): NEW "Someone else owns this page now. Decline this request."
- `request_not_open` (owner list): NEW "This one was already answered."
- `unconfirmed_email` (owner list): NEW "This person has not confirmed their email."
- `team_full` (owner list): NEW "This page's team is full."
- Any other refusal: the standard "Something went wrong" line, typed words kept, reason code (never personal data) to Sentry.

## Tests required
- A table test: every reason on the contract page for request, answer, claim and redeem gives a screen or line; an unknown one gives the standard line.
- Each hint and claimed value opens the drawn case; no match and a failed match call both reach the photo step.
- Double tap on Send, Ask to join, Go to my page, Approve and Decline sends one call each.
- Signed out on each of those calls goes to the email step with typed words kept.
- Reload on cases 09 and 12 returns there with the words kept; an open request brings back case 11.
- Sent link: every redeem status; emailed link comes back to /claim/<token>; `organiserTicketing` off skips get paid.
- Switch off: sent link page, public card, owner list and `claim=1` routing are as on main.
- 390x844 and 320 wide: nothing spills sideways on any of the 17 cases.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- signed out: every new call treats 401 with 42501 as signed out: back to the email step, typed words kept; the public card shows "Sign in to claim".
- no signal: standard line, buttons usable again, nothing typed is lost; a failed match check lets the person carry on.
- reload or back: match step and words kept on the phone; an open request shows "checking"; /claim/:token redeems again safely (own used link answers ok).
- second save: buttons lock while a call runs; a repeated request answers `request_already_open` and shows the drawn state; a repeated answer shows "already answered".
- account type: a person with a page goes to the home; a manager gets `already_member` words; only an admin sees the owner list.
- off or not loaded: switch off is exactly main; `flag_off` from the match check carries on; `feature_off` on a link keeps today's words; a lazy screen still loading shows the shell with nothing tappable.

## Do NOT touch
The job 1 list, except PublicClaimCard and NeedsYou, which this job owns. Still not this job: the site header, footer, /for-organisers, every "Join" and "Get listed" button (a later job), EventCalendar, calendar/**, ui/dialog.tsx, supabase/**, workflows, the organiser p3 screens, profile photo files (another job), the prototype folder.

## Done when
- Pushed to claude/organiser-doors-build (PR #3571). Do not check prototype files into the branch.
- The handover holds a "PR body" block that replaces job 1B's whole text for the PR: what both jobs built, "## Verified on real data", "## Phone QA", the coverage count, all words not in the mockup, a tap table (button | destination | prototype/OLD), and the per-job CI table.
- Tests green; every CI job step that applies has been run.
- The last commit subject ends with the [worker-done ...] marker.

If you run short of context: push what you have and write the handover first, saying which parts are done.
