# Handover: teacher profile check fix1 (PR #3261, dt_dc20f1b3120d)

## Done
- B2 no_profile: WhatsApp message instead of a form (TeacherProfileCheck.tsx:147-159).
- N2: area opens only on a `complete` re-check; else form + answers kept, re-check line (:84-85, :136).
- N5: CityPicker notFoundSlot replaces the Request / unavailable prompt (city-picker.tsx ~274).
- Double-tap ref guard (:69), found by the new test.
- Tests: 22 pass; the 5 new ones failed on the unfixed code first.
- Inventory: teacher-profile-check-fix1-INVENTORY.md. PR body: teacher-profile-check-fix1-pr-body.md (both check scripts exit 0).
- Merged origin/main into the branch (it was behind).

## Left / needs owner or orchestrator
- B1 PR body: NOT applied to PR #3261. The worker may not run gh api, and gh pr edit is refused here. Paste teacher-profile-check-fix1-pr-body.md into the PR.
- Preview URL is the branch alias, not opened (Vercel hosts blocked by the sandbox network).
- `npm run lint`: 6 links red (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid). All 6 are also red on origin/main 5f7434d, and none name a branch file.
- N1, N3, N4, N7 for the owner (see PR body).

## Checks
tsc run on the final head: 0 errors in branch files. check:mojibake clean. PR CI per job: not read (no gh api).
