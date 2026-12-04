# BRIEF: fix review r1 findings on Website PR 2814 (teacher claim link)

Size: 6 files, ~150 lines. Design: none (journey mockup https://claude.ai/artifact/Fmob4magSvmqe4RPZgwwix).

Repo 123constante/bachata-website. Push ONLY to the existing branch `claude/teacher-claim-web-link` (PR #2814); never merge or approve. Read the review first: `git fetch origin claude/review-web-2814-r1` then `git show FETCH_HEAD:docs/review/web-2814-r1.md` (use MSYS_NO_PATHCONV=1 on Windows). The DB side (admin PR #2842, migration 20261203235426_teacher_admin_claim_link_v1.sql, branch claude/teacher-admin-link-db in repo 123constante/bachata-admin) is fixed and final: match it exactly. Flag teacherAdminClaim stays default OFF.
Fix exactly:
1. F1: pair rule in the web must equal the DB rule (`&`, `and`, `y` as whole words, over display name, first name and surname). Preferred: list call already returns the names; if the list RPC has no is_pair field, copy the rule exactly. Map the `pair_profile` refusal to its own message ("Two people share this profile. Make this link by hand.").
2. F2: `redeemTeacherAdminClaim` must return `ok` and profile id. `already_linked` with ok:false shows "Your account already has a profile. Ask the person who sent the link." and does NOT navigate; ok:true goes to /account/t.
3. F3: one scrub rule for hex runs of 32+ characters in the route in `src/lib/clientErrorReporter.ts` AND `src/lib/webVitals.ts` p_path, with a test using the claim route.
4. F4: tests: api file tested against a mocked rpcLoose (RPC names, argument keys, answer mapping); non-admin and signed-out render cases (do not mock the admin gate to always-true in those cases); assert the landing after a successful claim; flag-off render; cases for ' y ' pair, already_linked ok:true and ok:false, rate_limited, share cancel.
5. F5: signed-in owner tapping a used link goes to their area or sees "You already claimed this profile."
6. F6 copy says "a code" not "6-digit code". F7: on share-sheet cancel (AbortError) fall back to clipboard copy; do not mark the row sent unless shared or copied. F9: disabled "Make by hand" shows one reason line. F10: raw punctuation to entities or \u escapes, remove dead `proving` state, add a short page title "Claim your profile", `claimMessage` must not greet "Hi Unnamed" (use "Hi").
Skip F8, F11, F12 (owner awareness only). Do not change anything else.
Run vitest on src/modules/teacher-claim and `npm run check:mojibake`. Push once; last commit subject ends [worker-done <ticket>]. Stop after the push and report.
