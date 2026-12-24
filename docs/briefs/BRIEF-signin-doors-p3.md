# BRIEF: cream email and code steps on the doors with their own box (sign-in doors, PR 3 of 3)
Brief-version: 2
Branch: claude/signin-doors-p3
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 40%.
Size: 15 files, 1200 lines
Design: owner-approved drawing 2026-12-24. Its box is src/components/auth/SignInPanel.tsx (already on main); what goes where is written below.

## Goal
Team invite (/invite/:token), claim link (/claim/:token), add-events and start-organiser show their email step and code step in the same cream box as the rest of the site. Their logic, their surroundings (which stay white) and their own title and button words do not change. Behind the existing flag signinDoors (VITE_ENABLE_SIGNIN_DOORS). Off = exactly today. Plus the signed-out going words (below).

## What main lacks
- The cream box on own-box doors -- grep: SignInPanel in src/modules/admin-organisers, src/modules/organiser

## Files
- src/modules/admin-organisers/join/JoinPage.tsx (team invite)
- src/modules/organiser/claim-link/ClaimLinkPage.tsx (claim link)
- src/modules/organiser/doors/screens.tsx, ClaimDoor.tsx (add-events)
- src/modules/organiser/self-signup/SelfSignupPage.tsx (start-organiser)
- src/modules/organiser/shared/components/EmailCodeProof.tsx (cream only through a per-caller prop)
- src/modules/going/goingCopy.ts, src/modules/event-page/bento/blocks/RsvpBlock.tsx
- a unit test file per door

## The box
Render SignInPanel (place="inline") as the VIEW of each door's email and code steps, driven by the door's existing state and calls. SignInPanel only shows things. Do NOT use SignInDoor here: each door keeps its own send, verify, bind and error handling. 8 code boxes (OTP_CODE_LENGTH). Do not restyle SignInPanel; small additions only.
- Team invite: title "Your email", hint "We'll send you an 8-digit code. No password needed.", consent={false} (no terms line today).
- Claim link: title "What's your email?", button "Email me a code".
- Add events: title "What's your email?", hint "We send you a code. No password.", button "Email me a code".
- Start organiser: same treatment, keeping its own words.
Consent words and recording stay as each door has them today. Where a door's existing state has no match for a panel prop (resend wait, lock, retry), show what the door really does; never show a control that does nothing.

## EmailCodeProof is shared
It is also used by signed-in screens (OrganiserSheet, PublicClaimCard, TeacherLinkClaimPage, ClaimAnyonePage). Those stay exactly as today: cream only when the caller passes the new prop, and only the callers that are a claim step for a signed-out person pass it.

## Words (also behind the flag; off = today)
- goingCopy signedOut: "It's free: add your email, finish your dancer profile, and your first name shows here."
- goingCopy anonymous: "You're browsing as a guest. Add your email to say you're going."
- RsvpBlock BOX_COPY.signIn never renders: delete it if a grep confirms; if it does render, use "Say you're going to see who's coming".
Use the file's existing apostrophe constant.

## Rules that must survive (test each)
Team invite still binds the email BEFORE the send. Claim link, add-events and start-organiser never leave the page. No createUser change at any door. Terms are recorded where they are today. Reload mid-code behaves as today (nothing re-sent; a second code would void the first).

## Failure list
Wrong code; expired code; resend inside the cooldown; rate limit; send fails; refused provider; offline (typed email and code kept); double tap on send and verify; reload mid-code; emailed link used after the code; signed in in another tab; storage blocked; Enter key and iOS code autofill.

## Six situations (build and test each)
- Signed out: the case that sees the box.
- No signal: message shown, email and code kept.
- Reload or Back: as today per door.
- Second save: double tap sends once, verifies once, claims once.
- Account type: landing unchanged.
- Off or not loaded: switch off = today's screens; lazy chunk failure = existing retry.

## Do NOT touch
Ticket buying (picker, TicketsBlock, CodeBoxes styling), class-join, teacher-claim, ambassador, door-join pages (PR 2, built in parallel), SignInDoor.tsx, useAuth, the Supabase client, migrations, workflows. Never merge or approve. Never run gh api: read files with git.

## Done when
Tests green; tsc, npm run lint, check:mojibake, knip, bundle/perf budgets and every applicable CI job run before the last push; at 390x844 and 320 wide with the switch on nothing spills. HTML entities in new JSX. One PR from claude/signin-doors-p3, repo PR template including "Verified on real data" (say what was not verified) and Phone QA. Commit subject ends "[worker-done <ticket>]". Report head sha and minutes taken.
