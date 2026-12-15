# BRIEF: teacher onboarding, sign-up city and claim-page text (fix2b, Website repo)

Branch: claude/teacher-onboarding-fix2b. Existing switches VITE_ENABLE_TEACHER_ROLE_SIGNUP (sign-up city) and VITE_ENABLE_TEACHER_CLAIM_SIGNUP (claim page text); both stay OFF, no new switch. Model: Sonnet.
Size: 4 files, 150 lines
Design: none (no new screen; frozen sections C and D of https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed)

## Inventory first
Before editing, write docs/handover/INVENTORY.md listing every field, state and option on the touched screen (file:line cited, GAPs listed) and end it with a coverage count (N of N covered). Then build.

## Why
Opus review found:
F2: in src/pages/Auth.tsx (about line 901, the sign-up City picker) the picker lists only switched-on cities. A Madrid teacher must pick a wrong city. The check screen already uses `anyCity` (CityPicker in src/components/ui/city-picker.tsx, rpc search_cities_any_v1).
F5: src/modules/teacher-claim/TeacherLinkClaimPage.tsx line about 100: with the claim switch on, the text "Create an account to take over this page. You can add your photo next." shows even for a signed-in person (who sees "This is me").

## What to build
1. F2: in Auth.tsx pass `anyCity` to the sign-up CityPicker ONLY when VITE_ENABLE_TEACHER_ROLE_SIGNUP is 'true' (use isTeacherRoleSignupOn from src/modules/areas/teacherProfileCheck/flag.ts, or a local check of the same env, whichever keeps imports clean) AND the person ticked Teacher in the role step. Otherwise today's behaviour exactly. Auth.tsx is large: grep, read a slice, edit with scripts/safe-edit.py.
2. F5: show the "Create an account..." line only when signup && !user; for a signed-in person under the switch show today's signed-in wording (the same text the page shows with the switch off for a signed-in person).
3. Tests: Auth: switch on + Teacher ticked = CityPicker gets anyCity; switch on without Teacher = no anyCity; switch off = no anyCity. Claim page: switch on + signed out = create line; switch on + signed in = no create line; switch off unchanged.

## Rules
- Switch OFF stays byte-identical in behaviour. knip clean. No raw Unicode punctuation in JSX. Do not touch TeacherProfileCheck.tsx (another worker owns it).

## Done when
PR from claude/teacher-onboarding-fix2b with body sections `## Verified on real data` and `## Phone QA` filled in (no TO FILL lines left; say honestly what is not verified). Write docs/handover/teacher-onboarding-fix2b-HANDOVER.md (5 lines). Push once. Never merge or approve. Final commit subject ends with [worker-done <ticket>].
