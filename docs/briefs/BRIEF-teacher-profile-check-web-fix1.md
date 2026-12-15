# BRIEF: fix review items on Profile check in teacher area (S2b fix1, Website repo)

Branch: claude/teacher-profile-check-web (same branch, same PR #3261). Switch VITE_ENABLE_TEACHER_PROFILE_CHECK stays OFF. Model: Opus.
Size: 4 files, 120 lines
Design: https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed (frozen mockup, sections B and C; read it with the Artifact tool, action read)

## Why
Independent deep review of PR #3261 at head c868e7a69510f8b2e111a5bbe9fd79cad686f9bc: BLOCK, two items. Report: docs/review/3261-r1.md on branch claude/review-3261-r1 (or ask: the findings are repeated below).

## First: INVENTORY
Before building, write docs/handover/teacher-profile-check-fix1-INVENTORY.md (INVENTORY.md style): each completion status the check can see (complete, incomplete, no_profile, error, signed_out, loading) with what the screen renders for it today, file:line cited in TeacherProfileCheck.tsx, any GAP listed, ending with a coverage count. no_profile must be a row.

## Fix (behind the switch; switch OFF stays byte-for-byte as today)
1. B2: TeacherProfileCheck.tsx ~134-141: status no_profile must NOT show the form (save can never succeed: UnresolvedPersonError / MissingDancerProfileError). Show NO_PROFILE_TEXT with the NO_PROFILE_CONTACT_URL link ("Message us on WhatsApp") exactly as profileCompletion.ts:85,126-128 does elsewhere, and keep the teacher area closed only on that message; nobody is left with a form that cannot save. Add a test for status no_profile.
2. N2: after a save, open the area only if the re-check result is complete. If the re-check is still incomplete or errored, keep the form and its typed answers and show the existing re-check line. Test both.
3. N5: in city-picker.tsx:~274 hide the existing "Request" city button when notFoundSlot is given, so only one not-found prompt shows. Default callers unchanged.
4. B1: fill the PR body: `## Verified on real data` and `## Phone QA` (check-pr-real-data-verified.mjs and check-pr-phone-qa.mjs must exit 0). Put the preview URL in it. Under Not verified list: N1 (single missing city/role still says "Add a photo", copy frozen, owner decides), N3 (switch on only after S1 other-cities is on, else the green note is false for off-city teachers), N4 (photo error after face-check refusal), N7 (link vs ghost button).
Nothing else changes.

## Failure list (each keeps or gets a test)
no_profile; error; signed_out; network error on save (typed input kept, retry works); re-check incomplete after save; double tap; photo busy.

## Files
TeacherProfileCheck.tsx, its test, city-picker.tsx (+ its test), the handover docs.

## Done when
Push once to claude/teacher-profile-check-web. Never merge or approve. Walk at 390x844 against mockup B and C where the screen is reachable. Final commit subject ends with [worker-done <ticket>].
