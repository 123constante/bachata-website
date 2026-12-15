Branch: claude/review-3237-r1
Size: 1 file, 30 lines
Brief-version: 2
Design: none (docs: review)

# Review of PR #3237, round 1 (sign-in change)

Review only; fix nothing. PR head 9cda754c4e79d21c642e4f9002540405f89147d3, branch claude/p464-claim-signup, base main. Goal: on /claim/:token a signed-out person with no account can get a code, verify it and claim. Deep review. Check: (a) shouldCreateUser is true only for that caller and only signed out; every other EmailCodeProof caller unchanged; (b) a new account's signup email carries a code that verifyOtp type 'email' accepts (read repo config, email templates, the join flow); (c) redeem and the server claim function accept a brand-new otp session with no profile (read the SQL, SELECT only); (d) new-account metadata matches what the signup triggers expect (user_type, role intent); (e) abuse: anyone with a claim link can now create an account with any mailbox they control, say whether the link check allows a wrong claim; (f) existing account path, rate limit, allowlist refusal, resend; tests and tsc pass. Say why any PR check is red.

## What main lacks
- the review document -- grep: Review of PR 3237

## Files
`docs/review/3237-r1.md`

## Output
Title `# Review of PR 3237 r1, head 9cda754c4e79d21c642e4f9002540405f89147d3`, a heading exactly `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, a heading `## Hard-tier: PASS` or `## Hard-tier: FAIL`, then one line per finding with file:line. Push once. Never merge, approve or apply.
