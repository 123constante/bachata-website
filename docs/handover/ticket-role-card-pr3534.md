# Handover: PR #3534 (ticket role card)

The PR body could not be set from the cloud session: `gh pr edit` is refused (GraphQL) and the task forbids `gh api`. Paste everything below the line into the PR #3534 description.

tsc run on 4f05bcb: 0 errors in branch files. PR checks: not read (no API access used).

---

## Summary
- One-tap lead/follow card on the buyer's ticket screen (poster layout only). One tap saves `dance_role` and nothing else; a successful save counts `ticket_role`. Card and CSS copied from the brief (brief/ticket-role-card).
- Funnel count: the prod allowlist does **not** have `ticket_role` yet (read 2026-12-22), so the count is silently dropped until the admin migration is applied. Saving is unaffected.
- Outside the brief's 6 files (3 one-line edits): contract test step count 10 to 11; `TicketsScreen.poster.test.tsx` stubs the card (no query client there); `check-lazy-route-css.mjs` allows the card's lazy CSS.

## INVENTORY
| Item | Card behaviour | Source |
|---|---|---|
| dance_role null (170 on prod) | card asks | api/types.ts:12, TicketRoleCard.tsx:27 |
| dance_role Leader (71), Follower (101), Lead and Follow (35, shown as "Both") | no card | api/nextStep.ts:100 |
| view tickets, none | card | TicketsScreen.tsx:58, tickets/model.ts:28-29 |
| view loading, pending, processing, paid_email, failed, qr_error | no card | tickets/model.ts:22-27 |
| view-only | no card | gate/DancerAreaGate.tsx:31, TicketRoleCard.tsx:27 |
| profile read: not signed in, loading, error (incl. no_profile) | no card, silent | api/useMyDancerEdit.ts:51, RPC my_dancer_edit_v1 |
| poster flag off, or profile finished | no card (other layout untouched) | TicketsScreen.tsx:50 |
| save: ok, server error, offline, double tap | saved / message and buttons / message, nothing sent / one save | RPC save_my_dancer_profile_v2, TicketRoleCard.tsx |

GAPs: (1) `ticket_role` missing from the prod funnel allowlist. (2) If the role is the only thing missing, the save finishes the profile, so the screen can switch to the finished layout and the "Saved" line goes with it (not walked).

Coverage: 8 of 8 rows handled; 2 GAPs listed.

## Verified on real data
- Shapes surveyed: prod read-only: dance_role counts above; funnel table CHECK and record_auth_funnel_step_v1; my_dancer_edit_v1.
- Checks run: new TicketRoleCard tests (20); vitest src/modules/dancer-app and src/lib green; tsc 0 errors on 4f05bcb; knip and mojibake pass; lint, chunk-cycles, bundle-budget, lazy-route-css and check:images fail the same way on main (only new item, TicketsScreen.css, is allow-listed).
- NOT verified: full unit suite (timed out locally, CI runs it); e2e smoke; no signed-in walk against prod; preview URL (api.vercel.com blocked from this session); Undo SQL not applicable.

## Phone QA
- Sizes checked: 390x844 (local dev server, mocked data)
- Walked: ticket view none and one QR ticket; ask, failed save, retry, saved; buttons 48px tall; no sideways scroll.
- Not verified: real phone, deployed preview, offline on a device.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAcoaBTYVUPZQSK4LB
