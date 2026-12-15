# BRIEF: fix review items on Create account on claim link (S4 fix1, Website repo)

Branch: claude/teacher-claim-signup-web (same branch, same PR #3262). Switch VITE_ENABLE_TEACHER_CLAIM_SIGNUP stays OFF. Model: Opus.
Size: 5 files, 90 lines
Design: https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed (frozen mockup, section D; read it with the Artifact tool, action read)

## Why
Independent deep review of PR #3262 at head d4b7ddd02237: BLOCK, two items. The signed-out claim screen does not match mockup D, and .env.example was not changed although the handover says it was. Owner chose (2026-12-15) to ADD the city line, so the screen must match the mockup exactly.

## First: INVENTORY
Before building, write docs/handover/teacher-claim-signup-fix1-INVENTORY.md (INVENTORY.md style): every element, state and text of the switch-ON signed-out claim screen from mockup D (bar title, card, dashed empty-photo circle, name, `Teacher · <City>` line, the two buttons, any small print), each with the exact copy and the source of its data, file:line cited for the current page, any GAP listed, ending with a coverage count.

## Fix (behind the switch; switch OFF stays byte-for-byte as today)
1. TeacherLinkClaimPage.tsx ~82-84 (the signed-out switch-ON branch): replace the bare h1 + name line with the card from mockup D: bar title "Is this you?", bordered card, dashed empty-avatar circle, bold name, then a line `Teacher · <city>`. Copy sizes, spacing, colours exactly as in the mockup. The city comes from the link check (peek_teacher_admin_claim_link_v1) field `city`. That field is added by a separate admin PR that may land after this one: when `city` is missing or empty, show just `Teacher` (no dot, no trailing separator). Read `city` defensively in the peek parser (string or null).
2. Add `VITE_ENABLE_TEACHER_CLAIM_SIGNUP=` to .env.example beside VITE_ENABLE_TEACHER_DETAIL= and correct the handover so it states what was really done.
3. Add one test: shouldHonorReturnTo({ returnTo: teacherLinkReturnTo(T), isSignupFlow: true, organiserSelfServe: true, organiserSignup: true }) is true (src/lib/auth-otp-routing.ts). Name the VITE_ENABLE_ORGANISER_SELF_SERVE dependency in the PR body under Not verified.
4. Tests for the card: city present, city null, city empty string, switch OFF unchanged.
Nothing else changes.

## Failure list (each keeps or gets a test)
network error on peek; used / revoked / expired / invalid; signed in; email_unproven; taken; already_linked; rate_limited; city missing. Typed input is never lost: no typed input on this page.

## Files
the claim page, its peek parser/type, its test file, .env.example, the handover docs.

## Done when
Push once to claude/teacher-claim-signup-web. Never merge or approve. Walk at 390x844 against mockup D and put the preview URL in the PR body. Final commit subject ends with [worker-done <ticket>].
