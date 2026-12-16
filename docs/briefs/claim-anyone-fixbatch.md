# Claim anyone: walk fix batch (toast on screen, no finish-profile hop)

Brief-version: 1
Branch: claude/claim-anyone-fixbatch
Fix-of: #3352
Size: 4 files, ~80 lines
Model: opus (sign-in path)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen; toast sits at the bottom of the screen)

## Goal
Two defects found on the live-preview walk with the switch VITE_ENABLE_CLAIM_ANYONE on. Switch off stays exactly as today.

## What main lacks
- changes: the toast is portalled to the page body -- grep: createPortal in AdminPeopleWaitingPage.tsx

## Inventory first
Before editing, write INVENTORY.md in your notes: every path in AuthCallback.tsx that can arm or follow the
finish-profile hop (arm call, stored pending returnTo, signup, signin, emailed link) with file:line, and every
transient fixed-position element in AdminPeopleWaitingPage.tsx. Give a coverage count.

## Files
1. `src/modules/teacher-claim/AdminPeopleWaitingPage.tsx`
2. `src/modules/teacher-claim/__tests__/AdminPeopleWaitingPage.test.tsx`
3. `src/pages/AuthCallback.tsx`
4. `src/pages/__tests__/AuthCallbackClaimFinishHop.test.tsx` (new)

## Fixes
1. The "Copied" toast is inside GlobalLayout's motion.div, so `fixed bottom-[16px]` resolves to the bottom of the
   page and is off screen on a long list. Render it with `createPortal(..., document.body)`. Same classes, same text.
   Spec: at 390x844 the toast top is at viewport y=792.
2. A first sign-in that started from a claim link arms the finish-profile hop (`shouldArmFinishHop` call), so the
   person lands on /app/welcome and not on the claim page. Do not arm the hop when CLAIM_ANYONE_ENABLED and
   isTeacherClaimReturnTo(safeReturnTo, or else the sanitized stored pending returnTo). Read the stored value
   before anything removes it. Later sign-ins and non-claim returns behave as today.
3. Tests: claim returnTo in the URL (not armed), claim returnTo only in storage (not armed), non-claim returnTo
   (armed), switch off (armed), toast is a child of document.body. Run them against the unfixed code first and say
   which failed.

## Done
`npx vitest run src/pages src/modules/teacher-claim` and `npx tsc --noEmit` clean for branch files. Push, do not merge.
