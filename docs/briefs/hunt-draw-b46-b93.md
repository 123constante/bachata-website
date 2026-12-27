# Hunt B46 + B93: DRAW the terms line and the "Is this you?" step on the real app screens

Brief-version: 2
Size: 14 files, 700 lines
This is a DRAWING for the owner to approve, not a release. There is no "build this" yet.
Work on branch `draw/hunt-b46-b93` (create it from main). Push only that branch, in slices. Do NOT open a PR, do not merge, do not push any `claude/*` branch.
Never run `gh api`. No database change, no migration, no edge function change, no new flag.

## Why
- B46: the ticket box email code and the /invite/<token> page create accounts but never show the terms line. Every other sign-in shows `components/auth/ConsentLine.tsx`.
- B93: /claim/<token> takes over an organiser page as soon as a signed-in person opens the link, with no tap. It needs a confirm step first.

## What main lacks
- The terms line on the ticket box email step -- grep: prototype/hunt-consent
- A confirm button before a claim link is used -- grep: Make this mine
- A way to switch account on the claim link -- grep: Use a different email

## How to draw
- Change the real screen components. Keep screen files presentational: data comes in as props or from the file that already fetches it. These exact files move into the app later.
- `prototype/hunt-consent/` holds `data.ts` (made-up data only), `main.tsx`, `index.html`, `vite.config.mjs`, `build.mjs`, `walk.mjs`. Copy the harness style of `prototype/photo-nudge/` or another folder under `prototype/`.
- Every case is shown with the real site header and footer the live route has around it, chosen by `?case=<name>`, inside one index page that links them in journey order with a short plain title per case.
- Cases: `ticket-email`, `ticket-code` (ticket box, with the line `By continuing you agree to our Terms and Privacy` under the button, using ConsentLine; keep the existing "Terms of sale" link); `invite-email`, `invite-code` (invite page, same line, using DoorPanel/SignInPanel's consent line); `claim-confirm`, `claim-confirm-no-name` (claim page, signed in on arrival: heading, organiser page name, `You are signed in as <email>`, main button `Make this mine`, quiet button `Use a different email`; same door look as the other claim screens; the no-name case says `this page`); `claim-working`.
- `claim-confirm` redeems only when `Make this mine` is tapped. `Use a different email` signs this phone out and shows the existing email step. In the drawing both only change the screen.
- `walk.mjs` opens every case at 390x844 and 320x640, reports sideways spill and page errors, and saves a screenshot per case. Commit the pictures under `prototype/hunt-consent/shots/`.
- Publish nothing else. Report the list of cases and anything you could not draw on the real component.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: claim link shows the existing email step, unchanged; the two code steps now carry the terms line.
- No signal: n/a because the drawing changes no request; the existing error lines stay.
- Reload or Back: the confirm step shows again after reload; nothing is used until the tap.
- Second save: `Make this mine` is disabled after the first tap.
- Account type: any signed-in account sees the confirm step with its own email.
- Off or not loaded: without the page name the confirm step says `this page` and still works.

## Files
- src/modules/tickets/TicketPickerB1.tsx
- src/modules/admin-organisers/join/JoinPage.tsx
- src/components/auth/DoorPanel.tsx
- src/modules/organiser/doors/ClaimDoor.tsx
- prototype/hunt-consent/
