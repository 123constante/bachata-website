# Brief: front door for organisers, review nits N1 and N2 (switch still off)
Brief-version: 2
Branch: claude/organiser-doors-nits
Lane: normal, Sonnet. Repo 123constante/bachata-website. Base main (e3d9f9dd2 or later).
Size: 6 files, 180 lines
Design: https://claude.ai/artifact/CSwX1zt1D7oHvgsgvAqmVy (owner said "Build this" 2026-12-22; the mockup is FROZEN).

## Inventory first
Read before changing anything: src/lib/auth-otp-routing.ts (hasOrganiserIntent and its branch, about lines 195-235), src/components/account/DancerHome.tsx (the two `organiserSection === "onboarding"` blocks), the declined card in src/modules/organiser/home/onboarding/OnboardingView.tsx (about lines 75-80 and 238-255), src/lib/__tests__/auth-otp-routing.test.ts, src/lib/__tests__/organiserDoorEntrances.table.test.tsx.

## Goal
Two review findings from website#3574 (docs/review/3574-r1.md on branch claude/review-3574-r1). Both only happen with flags.organiserDoor on.

## What main lacks
- extends: with the door on, only user_type organiser counts as organiser intent; teacher, dj and vendor accounts keep their old landing. -- src/lib/auth-otp-routing.ts
- extends: with the door on, a dancer whose access request was declined still sees the answer on the dancer home. -- src/components/account/DancerHome.tsx

## Files
- src/lib/auth-otp-routing.ts
- src/components/account/DancerHome.tsx
- src/modules/organiser/home/onboarding/OnboardingView.tsx (only to use the shared declined card)
- src/modules/organiser/shared/components/DeclinedRequestsCard.tsx (new)
- src/lib/__tests__/auth-otp-routing.test.ts
- src/components/account/__tests__/DancerHome.declined.test.tsx (new)

## What to build
1. N2: in the door branch only (flags.organiserDoor on), send an account with no page to the door only when user_type is exactly "organiser". teacher, dj and vendor go where they go with the switch off. Switch off: no change at all.
2. N1: move the "Request declined" card (same words, same testids, same classes) into DeclinedRequestsCard.tsx and use it in OnboardingView. In DancerHome, when flags.organiserDoor is on, organiserSection is "onboarding" and the organiser check did not fail, show that card beside the door link, fed by declinedRequests(requests). No declined request: nothing new on screen. Keep the card out of any lazy onboarding chunk: DancerHome must not import OnboardingView.
3. No new words.

## Tests required
Run each new test on the unfixed code first and see it fail.
- auth routing, door on: teacher, dj and vendor with no page do not get /add-events; organiser does. Door off: unchanged.
- DancerHome, door on: a declined request shows the card; none shows no card. Door off: no extra card.
- Existing Onboarding tests stay green. Run `npm run typecheck`, the unit tests of the folders above and eslint on the changed files.

## Six situations
- Signed out: no change, neither screen or branch is reached signed out.
- No signal: the card is absent when requests did not load; the existing organiser-check-failed state is unchanged.
- Reload or Back: read-only, same result.
- Second save: nothing is saved.
- Account type: organiser intent is "organiser" only; teacher, dj and vendor tested.
- Off or not loaded: switch off behaves exactly as main.

## Do NOT touch
The switch value, database, migrations, workflows, .env files, prototype folders, src/pages/AuthCallback.tsx.

## Done when
- Tests above green, no type error main does not also have.
- The last commit subject ends with the [worker-done ...] marker.
