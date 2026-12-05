# Brief: raffle role tap after entry (Website)

Size: 4 files, 200 lines (one flag, one component block, one refusal line, tests)

Repo: 123constante/bachata-website. New branch `claude/raffle-role-tap-web` from origin/main. The database side is LIVE (admin#2869 merged; function `raffle_set_entry_role_v1(p_phone_e164 text, p_role text, p_session_id uuid, p_honeypot text DEFAULT NULL)` returns `{ok:true}` always, or `{ok:false, reason:'invalid_role'|'session_required'|'phone_invalid'}`). Owner approved this mockup 2026-12-05: https://claude.ai/artifact/BAMGyeSsKNns1BvR2Xm9Pp (clone it literally: copy, taps, pixels).

## Do
1. Flag: in `src/lib/featureFlags.ts` add `raffleRoleTap: import.meta.env.VITE_ENABLE_RAFFLE_ROLE_TAP === 'true'` (default off, same pattern as `raffleWinnerHeadsup`).
2. In `src/modules/event-page/bento/modals/RaffleEntryDialog.tsx`, inside the existing `redesignDone` "You're in!" block (line ~433), when `flags.raffleRoleTap` is on, show under the description, above the existing headsup line and Done button:
   - a divider block with `margin-top:14px; padding-top:14px; border-top:1px solid var(--line)`-equivalent of the sheet's border colour (#32271A), text-align left
   - bold 16px line `One tap: do you dance as a…`
   - 3 equal buttons in a row, gap 8px, each min-height 48px, border-radius 10px, 1px solid #32271A, background #130E09, font 16px weight 700, labels `Leader`, `Follower`, `Both`; selected one: border-color #FFA600, background #2a1c05, color #FFD58A
   - help text 12px #A99C88 margin-top 10px: `Some nights are for Leaders or Followers. This shows you the nights that suit you. Dance both? Tap Both: you see every night.`
   - ghost button under it (min-height 44px, radius 999px, 1px solid #32271A, colour #A99C88, 15px weight 700, margin-top 10px) `Skip, I'll answer later`, which only hides the question (Done button unchanged).
   - Tap saves via `rpcLoose('raffle_set_entry_role_v1', { p_phone_e164: <the phone just entered>, p_role: 'Leader'|'Follower'|'Lead and Follow', p_session_id: getRaffleSessionId(), p_honeypot: '' })`. Both = `'Lead and Follow'`.
   - After a tap: the selected button highlights, the bold line becomes `Saved: Leader` (or Follower / Both) with a small green tag `DONE` (11px, #7BD88F, uppercase, letter-spacing .08em, bold), and the help text becomes `Tapped the wrong one? Tap the other: it changes straight away.` Skip button disappears. A second tap calls the RPC again.
   - A typed or tapped answer is never lost: if the call errors, keep the button selected, show `Could not save that. Tap again.` in the help-text slot, and keep the Done button working. The RPC answers `{ok:true}` even when throttled or when the row is not found, so do not show an error for that.
   - The question must not block closing the dialog or the existing confetti / onSubmitted flow.
3. Winner link: in `src/modules/raffle-win/model.ts` add refusal text `role_not_fit: 'That night is for the other dance role. Pick another.'` next to `night_not_open`, and add `'role_not_fit'` to `REFUSALS` in `src/pages/RaffleWin.tsx:60`, behaving exactly like `night_not_open` (banner, stay on the pick screen). The winner link already asks for dance role in its profile step; do not change that.
4. Tests (vitest, mirror `RaffleEntryDialog.pool.test.tsx`): flag off = no question; flag on = three buttons, tap calls the RPC with the right role and p_session_id, selected state + `Saved: …` line, error keeps selection and shows the retry line, skip hides the question; `role_not_fit` is a refusal on the winner page.

## Rules
No other UI change. Flag stays OFF (do not set it in env files). Do not touch the winner night-pick list (the database already hides nights). Max 4 source files plus tests. Do not run the full test suite; run only the touched test files. Open one PR, put a Verified block in the body, add `[worker-done <ticket>]` to the final commit subject, stop after the push and report.
