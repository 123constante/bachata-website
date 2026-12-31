# Flyer inbox W3b handover (dt_8ec451a12f01)
Branch `feat/flyer-inbox-w3b`, base `main`. **No PR is open**: this worker may not use `gh api`, and nothing else here can open one.

- Done: everything in the brief, the 8 review points, tests, phone walk. tsc run on 7e99280: 0 errors in branch files.
- Open: open the PR with the body in `flyer-inbox-w3b-pr-body.md`; add the preview URL (Vercel's API is blocked by this sandbox's network); let CI run.
- Decide: `check:onboarding-write-doors` is red on `main` and gets one more finding here (`admin_add_named_person_v1`). The allow-list is in `scripts/`.
- Next: one real guest save by an admin on one date, then look at that date's public page.
