# P298 handover
Done: gate on pull_request_target (main checkout only), SHA-bound review-passed status, bot/same-repo/docs-review-only bypass, fail-closed pagination, CODEOWNERS, tests (18 green).
Left: owner click on PR; review-passed.mjs must post the `review-passed` status (separate change). Still NOT a required check.
Not verified: live run of the workflow (pull_request_target only runs from main after merge); npm run lint has 4 pre-existing red links in src/ (untouched).
