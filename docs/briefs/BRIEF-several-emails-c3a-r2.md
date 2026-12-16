# Brief: several emails C3a, review fixes (PR #3421)

Repo 123constante/bachata-website. Fix-of: #3421
Branch: claude/several-emails-c3a (exists; add commits, keep the one PR). Model: Sonnet.

Size: 5 files, 250 lines
Design: mockup v4 add-email boards (see docs/review/3421-r1.md F4). Only change on screen: input border colour after a failed send.

Read `docs/review/3421-r1.md` on branch `claude/review-3421-r1` first (git fetch + git show). Switch `flags.severalEmails` stays OFF. Never `gh api`.

## First: inventory
BEFORE changing code, update `docs/handover/several-emails-c3a-INVENTORY.md`: add one row for every state this round touches (lost join reply, closed while running, autofilled code, failed-send border, chunk failed to load), file:line cited, GAPs listed. End with a coverage count "X of Y rows match".

## Fix
- F0: `AddCallFail` in `src/lib/signinEmails.ts` loses `export` (knip red).
- F1: join (step 5) worked but its reply was lost: "Try again" gets `code_required` and shows "run out / Nothing changed". Once a join has been SENT and its reply was lost, a later `code_required` must not claim nothing changed: refetch the list, and if the typed email is now in it, show "Email added". If it is not in the list, keep today's "run out" view.
- F2: Close and Escape while a request runs: no later step (3, 4, 5) may start after the dialog closed. A join already sent cannot be cancelled: the list is refetched on close and again when that reply lands.
- F3: phone autofill puts the whole code in one box: spread it over the boxes exactly like paste does.
- F4: after a failed send the email input border is the error colour (board AddSlow), for as long as the error shows.
- F5: "It works for 15 minutes." stays or goes the same way after a step 3-5 network failure as after a confirm network failure (keep it).
- F7: if the lazy AddEmail chunk fails to load, the settings page must not fall into the page error boundary: small local boundary around the Suspense in `SignInEmails.tsx`, button stays usable for a retry.
- F6: leave as is.

## Tests
One test each for F1, F2, F3, F4, F7 in `SignInEmails.test.tsx`; each must fail on the old code.

## Done
`node scripts/check-knip.mjs` green, `npx tsc --noEmit -p tsconfig.app.json` 0 errors in branch files, vitest for account green, `npm run build` then `npm run check:bundle-budget` green (say so under Verified, or why not). Update `docs/handover/several-emails-c3a.md` and the inventory row for F4. Fill the PR body's "Verified on real data" and "Phone QA" placeholders honestly if the worker can edit it; if not, say so.
