Size: 3 files, 150 lines
Design: mockup v4 https://claude.ai/artifact/DrhKeYymWyYHMTQMbcGtxE screens 1 to 5 (frozen).

# Several emails C2, review fix round 1 (PR #3399, head 5d3ded8)

Repo 123constante/bachata-website. Continue on branch claude/several-emails-c2 (PR #3399 is open). Read this brief with `git fetch origin brief/several-emails-c2 && git show FETCH_HEAD:docs/briefs/BRIEF-several-emails-c2-r1.md`. Never run `gh api`.

## Inventory first
Before changing code, write INVENTORY.md (paste it in the PR body): every state, message and control in `SignInEmails.tsx` that the findings below touch, file:line, GAPs listed. End with a coverage count (X of Y).

## Fix (from the independent review, lines are `src/components/account/SignInEmails.tsx`)
1. BLOCKER `:65`: show the error card only when there is no data. A failed background refetch keeps the list, the "Removed" line and the open "Change main email" section with its typed text.
2. BLOCKER `:127,140,184`: two emails can mask to the same text, so the wrong one can be removed. When two masks in the list (main included) collide, show more leading characters until they differ (the full address if needed). The row and the Remove sheet and the "Removed" line use the same text. No collision = today's mask.
3. `:108`: after ok or not_joined, drop the row from the query data before closing the sheet.
4. `:62`: key the component state by user id, so a sheet or "Removed" line never survives an account change.
5. `:189`: start "Change main email" open when `user.new_email` is set.
6. `:162`: do not render "At 3 the add button goes away." unless the add button exists (`onAdd`).
7. Centre the "Change main email" link (mockup).
Do not restyle colours, font or the shared `SheetView`.

## Files (3)
`src/components/account/SignInEmails.tsx`, `src/components/account/__tests__/SignInEmails.test.tsx`, `src/lib/signinEmails.ts`.

## Done
A test for each of 1 to 6, each run against the unfixed code first. Run the whole unit suite (`npm run test:unit`), green. tsc 0 new errors. Update the PR body: fill every "TO FILL", keep a "Not verified" line.
