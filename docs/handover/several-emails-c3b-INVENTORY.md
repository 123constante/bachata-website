# Several emails C3b inventory (join two profiles)

Sources: AddEmail.tsx (A), JoinViews.tsx (J), SignInEmails.tsx (S), signinEmails.ts (L). Public page: none (signed-in only).

| # | Item | Where | Status |
|---|------|-------|--------|
| 1 | Routing 1 can_join -> Keep | A routeOtherCases | match |
| 2 | Routing 2 refusals message_us / both_sell_or_organise / join_move_both_organise -> Refused | A routeOtherCases | match |
| 3 | already_joined -> type view, taken, button disabled | A routeOtherCases + show | match |
| 4 | max_emails -> type view "You already have 3 emails." | A | match |
| 5 | code_required -> run out view | A | match |
| 6 | other refusal -> fallback | A | match |
| 7 | Frame (padding 16/16/96, gap 12, no X, back button 44px, h1 28/800/34) | A className, J | match |
| 8 | Keep: "We keep this one", row, Keep badge, masks via distinctMasks([user.email, typed]) | J | match |
| 9 | Keep: "This one is closed", "What happens" copy, Join my profiles, Not now | J | match |
| 10 | Name null -> masked as name, only "used d Mon"; missing date no "used" | J, L usedLabel | match |
| 11 | Joining card, skeleton bars 80%/55%, disabled button, "Please keep this page open." | J | match |
| 12 | Failed card, role=alert, Try again, Not now | J | match |
| 13 | Refused card, WhatsApp link new tab, Back to settings | J | match |
| 14 | Joined notice card above "Your emails" (role=status, OK_FG) | S | match |
| 15 | Notice survives swap remount; cleared on leaving page/sign out | L flag, S effects | match (see GAP) |
| 16 | join: one call per tap | A joinFlight | match |
| 17 | ok kept me / kept other + swap; none -> signOut + failed phase | A join/swapAway | match |
| 18 | kept_changed -> preview again and route | A join | match |
| 19 | lost reply / code_required after send (list check, swap check) | A join | match |
| 20 | Close while join runs: refresh list, swap if kept not me | A join | match |
| 21 | Server: preview accounts/refusals parsed, join replies | L | match |

GAP: Joined notice clears if the whole page unmounts during a swap before the new page claims it only when `survive` was already consumed; not exercised in a real swap (server switch off).
Coverage: 21 of 21 rows match.
