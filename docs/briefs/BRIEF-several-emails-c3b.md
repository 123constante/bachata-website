# Brief: several emails C3b, join two profiles (keep, joining, refused, joined)

Repo 123constante/bachata-website. Branch from fresh origin/main. One PR. Model: Sonnet.

Size: 5 files, 400 lines

Behind `flags.severalEmails` (exists, OFF). Switch OFF = today exactly. Keep tests table-driven and short.

Design: owner-approved mockup v4 (frozen), https://claude.ai/artifact/DrhKeYymWyYHMTQMbcGtxE , screens 11 (Keep), 12 (Joining / failed), 13 (Refused), 14 (Joined). Every text and style value is pasted below; do not invent any.

## Files
- `src/components/account/AddEmail.tsx` (`routeOtherCases` is the hook to replace)
- `src/components/account/JoinViews.tsx` (new: Keep, Joining/failed, Refused views)
- `src/components/account/SignInEmails.tsx` (the Joined notice)
- `src/lib/signinEmails.ts` (types for `accounts`, `refusals`, joined-notice flag)
- `src/components/account/__tests__/SignInEmails.test.tsx`

## First: inventory
BEFORE building, write `docs/handover/several-emails-c3b-INVENTORY.md`: every field, state and option from "Screens" below, the admin app's server replies ("Server facts"), the current Website (`AddEmail.tsx`, `SignInEmails.tsx`) and the public page (none: signed-in only), one row each, file:line cited, GAPs listed. After building, end it with a coverage count; the PR body says "X of Y rows match" and lists every visible difference.

## Server facts
- `join_preview_signin_email_v1({p_other_user_id})` -> `{ok, kept_user_id, closed_user_id, forced, can_join, refusals: string[], accounts: [{user_id, is_me, kept, forced, display_name|null, email_masked, last_used_at}]}`. `accounts[0]` is the signed-in user.
- `join_signin_email_v1({p_other_user_id, p_kept_user_id})` -> `{ok:true}` or `{ok:false, error}` (`kept_changed` = preview again). A used code answers `code_required`.

## Routing (every case that does not auto-join today)
1. `can_join` true -> Keep view.
2. refusals has `message_us`, `both_sell_or_organise` or `join_move_both_organise` -> Refused view.
3. `already_joined` -> type view, "That email is already on this account.", button disabled (existing `taken` state).
4. `max_emails` -> type view, "You already have 3 emails.".
5. `code_required` -> existing "run out" view.
6. Any other refusal -> the existing fallback view, unchanged.

## Join from the Keep view
"Join my profiles" -> Joining state -> `join_signin_email_v1(other, kept_user_id)`. One call per tap (double tap = one).
- ok, kept is me -> close the dialog, refetch the list, show the Joined notice.
- ok, kept is NOT me -> the signed-in session is now the closed account. Set the Joined notice, then `forgetSettledSwaps()` and `settleAccountSwap(currentSession, signOut)` (`@/lib/accountSwap`, `signOut` from `useAuth`; session from `supabase.auth.getSession()`). `'swapped'` -> close. `'none'` -> `await signOut()` and `setSwapPhase('failed')`. `'failed'` is already handled by the lib.
- `kept_changed` -> preview again and show the Keep view with the new kept (or route by the table above).
- reply lost or `code_required` after a join was sent -> first check as `advance` does today (email on the refetched list = joined). If kept is not me, also run the swap: `'swapped'` = joined. Otherwise a lost reply shows the failed state and `code_required` shows "run out".
- any other error -> failed state. "Try again" sends the join again. "Not now" closes.
- Close/unmount while the join runs: same rule as today (refresh the list when the reply lands). If kept is not me, still run the swap.

## Screens
Same full-screen Radix `Dialog.Content` as today, same `org-theme` variables (never hex, except where today's files already use OK_FG/OK_BG). Px sizes only. Board colours: page #0f0d0b, text #f6f1e7, muted #a39a8b, card #1a1713, line #2e2922, skeleton/disabled fill #231f19, error #ff8a7a, green #8fe0b0 on #1f3a2a, button #f6f1e7 / #15120e.

Frame for Keep / Joining / Refused: padding 16px 16px 96px, column gap 12. No X button. First line: "&#8249; Bachata Calendar" 13px muted, a button that closes (tap height 44px). h1 "Join your two profiles" 28px weight 800 line-height 34px.
Card: column gap 8, 1px line border, card background, radius 16, padding 16. h2 15px weight 600. Body 15px. Solid button: min-h 44, full, radius 12, padding 0 16px, 14px/600, no border. Outline button: same, 1px line border, transparent, text colour.

A. Keep (scrolls)
- Card "We keep this one": row (top border line, padding-top 8, min-h 44, space-between, gap 8): name 15px; under it 13px muted "{masked} &middot; used {d Mon}"; right badge "Keep" 11px/600, radius 8, padding 2px 8px, green on green fill, nowrap.
- Card "This one is closed": the other row, no badge.
- Card "What happens": 15px "Tickets, follows and bookings move to the one we keep." / "Empty details are filled from the other one." / "Both emails sign in to it." then 13px muted "Removing an email later doesn&rsquo;t move things back."
- Solid "Join my profiles", outline "Not now".
- {masked}: `distinctMasks([user.email, typedEmail])`, first for `is_me`, second for the other (NOT `email_masked`). Name = `display_name`; when null show the masked email as the name and only "used {d Mon}" below. Date = `last_used_at` as day + short month, Europe/London; missing = no "used" part.

B. Joining: one card: h2 "Joining&hellip;"; two skeleton bars 14px high, radius 12, widths 80% and 55%; disabled solid button "Joining&hellip;"; 13px muted "Please keep this page open."
Failed (replaces the Joining card): one card: `role="alert"` 13px error "We couldn&rsquo;t join them. Nothing changed. Both accounts work as before."; solid "Try again"; outline "Not now". No heading (the board's "If it fails" is a board label).

C. Refused: card h2 "We can&rsquo;t join these here"; 15px "Both accounts sell tickets or manage events, so we check them by hand. Nothing changed."; solid "Message us and we will sort it" (link, new tab, `dancerMessageUsUrl('Hi! I want to join my two Bachata Calendar accounts.')` from `@/lib/contactLinks`); outline "Back to settings" (closes).

D. Joined notice: on Account settings, a card ABOVE the "Your emails" card (same CARD class): `role="status"` 15px OK_FG "Done. One profile now."; 13px muted "We sent a short notice to both emails.". It must survive the remount an account swap can cause (module-level flag in `signinEmails.ts`, cleared when the person leaves the page or signs out).

## Tests
Table over routing rows 1-6; Keep text for kept = me and kept = other; join ok (both kept cases, swap called only for the second), `kept_changed`, lost reply, other error then Try again, double tap, swap `'none'`; switch OFF unchanged. Update the existing C3a tests that expected the fallback view.

## Done
tsc 0 new errors, tests green, knip and mojibake clean, `npm run build` ok. Server switch is off in prod, so say what was mocked. PR body from the template with a "Not verified" line.
