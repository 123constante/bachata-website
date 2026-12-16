# Handover: several-emails-c2 (dt_21dc2e7ad728)

Branch `claude/several-emails-c2`. PR not opened by the worker (gh api / gh pr not allowed in this run): open it from this branch with the body below.

Next steps: open the PR with this body, owner phone test with the switch on once the server switch is on; next slice = add flow (pass `onAdd`) and full-screen Change main email.

---

## Summary
Several emails C2 (brief `docs/briefs/BRIEF-several-emails-c2.md` on `brief/several-emails-c2`, mockup v4 screens 1 to 5): a "Your emails" section at the top of Account settings, listing the main email plus added sign-in emails, with Remove (sheet) and a "Change main email" toggle that shows today's `EmailSection`.

- `src/lib/signinEmails.ts`: `fetchSigninEmails()` / `removeSigninEmail()` over `rpcLoose` (the one narrow cast), `addedLabel()` ("Added 16 Dec", Europe/London).
- `src/components/account/SignInEmails.tsx`: loading / error / loaded / remove sheet; react-query keyed by user id; every address through `maskEmail`.
- `src/pages/AccountSettings.tsx`: mount only. `flags.severalEmails` OFF = exactly today (no lazy chunk fetched, no new RPC). ON = `lazyWithRetry` section replaces `EmailSection`; server `disabled` falls back to `EmailSection`. No `onAdd` passed yet (add flow is the next slice), so no add button.
- `scripts/onboarding-write-doors.json` (5th file, outside the brief's 4): `remove_signin_email_v1` added to `not_event_writes`, otherwise the `check:onboarding-write-doors` lint link goes red on the new file.

## Inventory (strings, states, controls vs brief)
| # | Item | Where |
|---|---|---|
| 1 | Switch OFF = today's EmailSection, no request | AccountSettings.tsx:400, 574 |
| 2 | Switch ON = section replaces EmailSection at top | AccountSettings.tsx:400 |
| 3 | Title "Your emails" | SignInEmails.tsx:40 |
| 4 | Loading: 3 bars 70%x14 / 45%x14 / 100%x44, radius 12 | SignInEmails.tsx:82-84 |
| 5 | Error alert "We couldn't load your emails. Check your connection." | SignInEmails.tsx:69 |
| 6 | Error "Try again" OUTLINE (refetch) | SignInEmails.tsx:71-73 |
| 7 | disabled = EmailSection | SignInEmails.tsx:63 |
| 8 | "Sign in with any of these. They all open this account." | SignInEmails.tsx:119 |
| 9 | role=status #8fe0b0 "Removed. {masked} no longer opens this account." | SignInEmails.tsx:121-123 |
| 10 | Main row (border-t, pt 8, min-h 44, between, gap 8), 15px masked | SignInEmails.tsx:21, 125-127 |
| 11 | "Main email · our emails go here" | SignInEmails.tsx:128 |
| 12 | Chip "Main" 11px semibold r8 2px 8px #1f3a2a/#8fe0b0 | SignInEmails.tsx:130-135 |
| 13 | Added row + "Added {d MMM}" Europe/London | SignInEmails.tsx:137-142; signinEmails.ts:52-58 |
| 14 | "Remove" button min-h 44, border --line-strong, r12, transparent, 0 12px, 13px semibold | SignInEmails.tsx:22-23, 143-145 |
| 15 | "Add another email" only with onAdd AND total < max | SignInEmails.tsx:92, 148-152 |
| 16 | "Change main email" underlined 13px muted min-h 44, toggles EmailSection below | SignInEmails.tsx:153-161, 189 |
| 17 | One email + add shown: "Have tickets under another email? Add it here." | SignInEmails.tsx:164-166 |
| 18 | Two+: "Up to 3 emails. At 3 the add button goes away." | SignInEmails.tsx:162-163 |
| 19 | Sheet title "Remove this email?" (SheetView) | SignInEmails.tsx:167-170 |
| 20 | Sheet body 15px "{masked} will stop opening this account. Your tickets and profile stay here." | SignInEmails.tsx:183-185 |
| 21 | DANGER "Remove email", OUTLINE "Keep it" | SignInEmails.tsx:172-180 |
| 22 | Removing: both disabled, one call, cannot close | SignInEmails.tsx:99-104, 169 |
| 23 | Failure alert "That didn't work. Check your connection and try again." | SignInEmails.tsx:28, 186 |
| 24 | Success / not_joined: close, refetch, removed line | SignInEmails.tsx:107-111 |

Coverage: 24 of 24, 0 GAP.

Visible differences from the brief's values: none known. `Up to {max_emails}` reads the server's max (3 today), so the line is identical. `Change main email` is left-aligned text (the brief gives no alignment).

## Verified on real data
- Shapes surveyed: prod `stsdtacfauprzrdebmzg`, read-only counts. `account_links_v1`: 0 links, 0 mains, max 0 per main, 0 null `signin_joined_at`; `auth.users` with null email: 0; `_account_signin_on_v1()` = false (server switch off, so every real user gets `disabled` and sees today's EmailSection). RPC signatures confirmed live: `my_signin_emails_v1() -> jsonb`, `remove_signin_email_v1(p_doorway_user_id uuid) -> jsonb`; list is ordered by `signin_joined_at`.
- Checks run: vitest `SignInEmails.test.tsx` (18 tests: loading, error+retry, throw, disabled, 1/2/3 emails x onAdd, add click, change-main toggle, remove ok / not_joined / failure / double tap / keep it, switch OFF no RPC, switch ON mount) + `AccountSettings.test.tsx` (52) + `accountSettings.today` regression (40) + `accountSwap.test` all green; `npx tsc --noEmit -p .` 0 errors; `npm run check:mojibake` clean; `npm run check:bundle-budget` main vs head (switch OFF) identical output (both FAIL on the same pre-existing budgets and the stale `dancer-app.tsx` entry); `npm run lint`: the links touching these files are green; 6 links red on main already (onboarding-write-doors for raffle/guest-list RPCs, no-social-word, architecture, rpc-typing, wallclock-brand, journey-grid), none naming these files.
- NOT verified: real RPC round-trip (server switch is off in prod and no links exist); the walk used mocked RPC replies. `/code-review` skill round not run (self-review only). Vercel preview not opened (no VERCEL_TOKEN; needs owner: Vercel token).

## Phone QA
- Sizes checked: 390x844 (production build, Pixel 7 profile, VITE_ENABLE_SEVERAL_EMAILS=true, mocked RPCs)
- Walked: /account/settings: list with main + 2 added, Change main email toggle, Remove sheet, remove failure (alert, sheet stays), remove success (disabled while removing, removed line, list refetched to 1 row, exactly 2 calls), list error state; no horizontal scroll.
- Not verified: 360x640 and other sizes; real device; the preview with the switch on (switch is off on preview/prod).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEcDiQZ1zn8Asz4xVU
