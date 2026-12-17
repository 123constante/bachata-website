Sign-up poster walk fixes E: tickets screen after paying, tickets box, expired link

Brief-version: 2
Branch: claude/signup-poster-walk-e
Size: 5 files, ~150 lines
Model: sonnet (screen routing behind the off switch)
Design: frozen mockup, spec files `docs/design/signup-poster/spec/<Case>.json` + `journey.html.md` on branch brief/signup-poster (`git fetch origin brief/signup-poster`, `git show`; never `gh api`)

## Rules
Only the poster sign-up path (flags.dancerSignupPoster) changes. Flag OFF, and screens already live in prod (gig poster, neon, edit profile), stay exactly as today. Found by a live walk at 390x844. Inventory first: write INVENTORY.md (every poster state you touch, with file:line), report the coverage count in the PR body, do not commit it.

## What main lacks
- extends: the Layout C redirect and the poster /auth and My tickets screens -- grep: dancerSignupPoster

## What to build
1. BUG: Layout C (on in prod) redirects /app/tickets to Home for an admitted unfinished buyer (`DancerAppRoutes.tsx` about line 79), so the poster small-QR screen never shows (case Ticket-option-3). With the poster flag ON and the profile incomplete: stay on /app/tickets, no redirect while the profile read is pending, tabs = Tickets plus locked Home, Nights, Me (`DancerAppShell.tsx` about lines 100-102). Complete profile and flag OFF: exactly as today. Test both.
2. /account/my-tickets poster profile box (`my-tickets-profile-box`): its heading is white on pink (unreadable) and it has no gap above it. Make it readable per the poster look with a normal gap; poster flag only.
3. Poster branch of `Auth.tsx` (about lines 678-740) never draws `callbackNotice`, so the "link expired" notice is lost (walk /auth/callback?code=bad-code). Draw it in the poster style; keep the typed email.

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. src/modules/dancer-app/shell/DancerAppRoutes.tsx
2. src/modules/dancer-app/shell/DancerAppShell.tsx
3. src/pages/Auth.tsx
4. src/modules/tickets/MyTicketsPage.tsx (or the one stylesheet the box already uses)
5. one test file

## Checks
Unit tests, `npm run typecheck`, `npm run lint` (no raw Unicode punctuation), knip, perf budgets, every other CI step that applies. One EARLY checkpoint push ([skip preview]) then the final push. If something cannot match the spec or needs another file, say which and why on this issue and stop.
