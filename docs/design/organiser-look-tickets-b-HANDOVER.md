# Get paid new look (part B) - handover

Branch `claude/organiser-look-tickets-b`. Flag `organiserLookTickets` OFF. PR NOT opened (worker has no PR tool: gh pr/api refused). Owner: open the PR with the body below, title `feat(organiser): Get paid new look (flag VITE_ENABLE_ORGANISER_LOOK_TICKETS off)`.

## Verified on real data
- Shapes surveyed: not run (Supabase survey not done this run); fixtures use the documented prod shapes (50 of 51 pages no Stripe row; started; waiting; connected) x owner/manager/contributor.
- Checks run: `npx vitest run src/modules/organiser/p3/tickets` 38 files, 1196 tests pass (new getPaidV2.matrix 47 written first, 26 red then green); `npx tsc --noEmit -p .` 0 errors; `npm run check:mojibake` clean; eslint 0 errors on touched files.
- NOT verified: browser walk, CI jobs, pre-ship, code-review, real-data survey.

## Phone QA
- Sizes checked: none.
- Walked: nothing.
- Not verified: 390x844 walk and the Vercel preview (no PR, so no preview URL yet).

## Notes
- Flag OFF keeps old markup (existing 38 tickets test files green). Flag ON swaps every part to GetPaidV2.tsx (inline styles, same ids/words/commands).
- Known: when ON, the Start/Screen frames are white, replacing the dark P3PushedShell header.
- Left: PR, phone walk, `npm run pre-ship`, code review.
