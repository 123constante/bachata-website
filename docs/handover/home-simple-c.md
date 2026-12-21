# Handover: home-simple C (gold dot + answers left)

## Done
- Gold dot on SwitchPill (organiser, teacher, DJ pills) when ANOTHER non-organiser role the person holds has required, not-done, not-declined answers. Same query pair as the sheet (my_roles_v1 + my_profile_progress_v1 with null organiser id).
- SwitchSheetV2: under dancer/teacher/DJ cards "N answers left · Finish your profile" (shared requiredLeftText). Tap = the card link (that role's area home); no separate profile route exists for teacher/DJ.
- Tests: src/components/account/profiles/__tests__/answersLeft.test.tsx (dot per area, declined, finished, not held, error, per-card count, singular).

## Prod shape (read from my_profile_progress_v1 source via read-only SELECT)
Steps come back for dancer, organiser and (teacher, dj when picked at onboarding OR held, declined skipped unless held) with area, field, required, done; `declined` is an array of teacher/dj. Dancer steps come from _profile_progress_p5 for the person's persona. The function needs auth.uid(), so it was NOT called for a real person; the client therefore also checks held roles (my_roles_v1) and dancer side, and filters declined itself.

## Verified
- vitest src/components/account/profiles: 232 pass. tsc --noEmit: 0 errors.
## Not verified
- 390x844 browser walk; real-organiser call of the RPC; full CI chain (pre-ship, lint); /code-review round; preview URL.
- Spec 26 dot is 22px (bell-badge shape); built empty, no count.
