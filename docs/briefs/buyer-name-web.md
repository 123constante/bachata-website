# Brief: Pre-fill the welcome name step with the Stripe buyer name
Brief-version: 2
Branch: claude/buyer-name-web
Lane: careful, Opus. Repo 123constante/Website. One PR.
Size: 5 files, 200 lines
Design: owner-approved mockup https://claude.ai/artifact/WNoXG32kBZCyUj67D8ZuCA (same parts as today's name step; only title, line and box value change)

## Goal
A ticket buyer sees their first name already in the box on welcome step 2 ("name") and approves it with one tap.

## What main lacks
- The name step never asks for the buyer's name -- grep: get_my_buyer_name_v1

## Files
- src/modules/dancer-app/screens/onboarding/PosterSteps.tsx (PosterName)
- src/modules/dancer-app/screens/onboarding/useBuyerFirstName.ts (new)
- tests/client/onboardingBuyerName.test.tsx (new)

## Contract (built in the admin repo by another job)
`supabase.rpc('get_my_buyer_name_v1')`, no argument, signed-in only, returns text or null: already the first word only, max 40 chars, casing fixed. It may not exist yet: any error, missing function or null = behave exactly as today.

## What to build
0. Inventory first: before building, write INVENTORY.md in your scratch folder (not committed): every field, state and option of the name step from the admin app, the current Website and the public page, file:line cited, GAPs listed. End it with a coverage count and put that count in the PR body.
1. In PosterName only: read the name when there is no stored `first_name` AND no kept draft for the name step. No read otherwise.
2. Fill the box only if the person has not typed in it (a typed-then-cleared box counts as typed). A late answer never replaces typed text. The pre-fill does not write the draft; typing does, as today.
3. When the box was pre-filled: title "Is this your name?", line "From your payment. Change it if it is wrong." They stay while the person edits. Otherwise title and line are unchanged.
4. Button, validation (`firstNameProblem`), save and error handling are unchanged. Nothing is saved without a tap. A failed save keeps what is in the box.
5. No spinner and no layout change while the read runs: the box is empty and usable.
6. Use HTML entities or \u escapes for any special punctuation. If the generated types lack the RPC, type the call locally; do not edit src/integrations/supabase/types.ts.
7. Tests: pre-filled and one tap saves it; edited value saves; typed-before-answer is kept; typed-then-cleared stays empty; kept draft wins and no read; existing first_name = no read; null and error = today's screen; failed save keeps the text.
8. Walk at 390x844 with mocked data. If a DB contract check fails only because get_my_buyer_name_v1 is not in prod yet, say so in the PR body; do not change the check.

## Do NOT touch
workflows (.github/**), .env*, OnboardingV3.tsx, Auth, routing, any file not listed under Files.

## Done when
One push; PR body lists the checks run and what was NOT verified; tests green; last commit subject ends with the [worker-done ...] marker.
