Branch: claude/organiser-team-guards-b
Size: 4 files, 200 lines max

# Brief: organiser guards B FIX 2 (independent review of PR #2943: FIX FIRST)
Brief-version: 1
Repo 123constante/bachata-website. Continue on the existing branch claude/organiser-team-guards-b (PR #2943). Model: sonnet. Same flag `organiserGuardsB`, default OFF; flag off = today exactly.

## Finding 1 (MEDIUM, money copy) GetPaid.tsx ~190
`more` is not gated on `stripeNudgeV2On()`. With V2 off the old card shows "Payments connected / Stripe pays the money into your bank account" next to the new Finish button while payouts are off: false. Fix: `const more = flags.organiserGuardsB && stripeNudgeV2On() && owner && ...` (state the V2 dependency in a comment).

## Finding 2 (LOW) GetPaid.tsx ~246, GetPaidV2.tsx ~126
Hub "go" button shows when `more` is true even when switchedOff. Add `&& !switchedOff` / `!c.switchedOff`.

## Finding 3-4 (LOW)
OrgSheet.tsx ~53: DB rule counts a page you own OR manage; message in selfServeErrors.ts ~196 says "own". Change the message to "You need to keep one organiser page you own or run. Ask the team to take over." (keep the regex match). Remove the needless cast `(p as unknown as {role?: string})`: HomeOrganiser.role is typed.

## Tests
Add: flag B on + nudgeV2 off + payouts false = no Finish button, old card unchanged; switchedOff + more = no go button; error message text.

## Do NOT touch
.github/**, .env*, migrations, other flags, files not named above (GetPaid.tsx, GetPaidV2.tsx, OrgSheet.tsx, selfServeErrors.ts, tests).

## Done when
typecheck + lint + touched tests green; one push on the same branch; PR body updated with checks run and what was NOT verified; last commit subject ends with the [worker-done ...] marker from your prompt.
