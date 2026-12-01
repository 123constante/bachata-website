Branch: claude/organiser-home-v2-fix3
Size: 3 files, ~40 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Organiser Home v2 FIX 3 (flag stays OFF): "Add your first night" shown to organisers who already ran a night

Design (owner-approved mockup v2): https://claude.ai/artifact/HiMLDAe9q85p9hzCQm3iAo . PR #2687 is merged; start a NEW branch `claude/organiser-home-v2-fix3` from origin/main and open ONE new PR. NEVER run `gh api`.

## What main lacks
- extends: Found on the owner's phone with a real organiser (Agapi Musicality Dance P...: 1 past night, nothing coming up). Home v2 showed the card "Add your first night / It takes about two minutes." and the list "No nights yet." Both are wrong: they have run a night; the Events tab says "Past nights 1". -- src/modules/organiser/p3/r4/r4HomeV2Model.ts
- extends: Cause: `src/modules/organiser/p3/r4/r4HomeV2Model.ts` line ~74: `if (!focus && !(i.clock === 'after' && i.last))` returns face 'none' with the first-night copy, even when `i.nights` holds past nights (older than the "after" window, so `i.last` is null). -- src/modules/organiser/p3/r4/r4HomeV2Model.ts

## Files
1. `r4HomeV2Model.ts`: face 'none' stays for an organiser with NO nights at all (past, draft or future): copy unchanged. When there are no upcoming nights but at least one past night (`i.nights.some(n => n.date < i.today)` or equivalent real signal), keep the same face but: card title "Add your next night", sub "It takes about two minutes.", button "Add a night"; list empty line "No nights coming up." (add to V2_COPY, never a second copy of copy). Draft-only organiser: say "Add your first night" is fine only if they have never had a published night; decide from the real data shapes and write the choice in the handover.
2. `src/modules/organiser/p3/r4/__tests__/r4HomeV2Model.matrix.test.ts` (+ `r4HomeV2.matrix.test.tsx` if it asserts this copy): add rows for: no nights at all; only a past night older than the after-window; only a draft; only past nights plus clock night/after. Red first, then green.
3. Run the whole `npx vitest run src/modules/organiser` (consistency matrix included).

## Must hold
Flag OFF behaviour unchanged. No money, tickets only. Plain words. HTML entities / `\u` escapes, no raw curly quotes. Do not change the faces for organisers who have upcoming nights or a last night within the after window.

## Do not touch
supabase/**, workflows, scripts/**, .env*, r4.css, r4Model.ts, other r4 screens, `consistency.matrix.test.tsx`.

## Done when
`npx vitest run src/modules/organiser` green (paste counts), typecheck no NEW errors, `npm run check:mojibake` clean. Last commit subject ends with the done marker from the ticket. Write `docs/briefs/organiser-home-v2-fix3.handover.md` with an honest Not verified.
