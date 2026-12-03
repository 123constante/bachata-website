# BRIEF: sign-in returns to the event; account icon one hop (PR2 of 2)

Repo: Website. Branch: claude/signin-hint-s2. One PR. Same switch `signinHint` as PR1 (src/lib/featureFlags.ts, VITE_ENABLE_SIGNIN_HINT === 'true'); add the flag line only if absent. Default OFF.
Size: 5 files, 300 lines max (src/lib/authRouting.ts new function only, src/components/GlobalHeader.tsx, src/pages/Auth.tsx, src/pages/Account.tsx, 1-2 test files in tests/client/).
Design: owner-picked options page https://claude.ai/artifact/Rvvn2yAeWjeRKvvpqzvjic (Fix 1 A, Fix 2, Fix 3); no new screen, the header Account icon reuses the existing one (mockup: none needed, see DESIGN-REGISTRY header row).
Owner words: "Seamless sign-in journeys: subdomain false Sign in, extra hops to dashboard." Owner click 2026-12-03: landing = STRAIGHT to dashboard (one hop); plan "Smaller" chosen after an independent critique.

## Problems (measured live at 390x844)
A. On an event subdomain, tapping "Sign in" goes to www /auth?mode=signin&returnTo=%2F%3FoccurrenceId%3D... (app/lib/eventHostForward.ts:30 already forwards /auth to www and keeps the query). returnTo is a relative path built in GlobalHeader.tsx:~105 (`here = pathname+search`); on a subdomain that is `/` or `/<night>`, and on www `/` is the calendar home, so a signed-in person lands on /city/london-gb, not back on the event.
B. Account icon chain /account -> /account/o -> /account/p3 (3 navigations in 0.65s; Account.tsx:~56-57 `<Navigate to={legacyAccountPath("home", ...)} replace />` then organiser redirect).

## Change (flag on only; flag off = byte-identical)
1. src/lib/authRouting.ts: ADD `sanitizeEventReturnUrl(raw: string | null): string | null`. DO NOT change `sanitizeReturnTo` (20 files import it; most pass the result to React Router navigate). Accept only: `new URL()` parses, protocol exactly `https:`, no username/password, no port, hostname = `<label>.bachatacalendar.co.uk` with one DNS label [a-z0-9-]+ not in RESERVED_LABELS (app/lib/eventSubdomain.ts:16: www, api, admin, app, mail, cdn, static, assets, status, blog, docs); path and query kept, hash dropped. Everything else null. Backslashes, `@`, encoded dots, `javascript:`, `//evil`, `x.bachatacalendar.co.uk.evil.com`, `evilbachatacalendar.co.uk`, mixed-case tricks must all return null.
2. GlobalHeader: flag on AND on an event subdomain: sign-in href is `/auth?mode=signin&returnTo=<encodeURIComponent(window.location.origin + pathname + search)>`. On www and flag off: unchanged (buildSignInHref).
3. Auth.tsx (~118-155 `explicitReturnTo`, `navigate(returnTo)`): flag on: if the returnTo param passes sanitizeEventReturnUrl, the "already signed in" effect and the post-sign-in exit use `window.location.assign(url)` instead of navigate. Otherwise today's path. Magic-link/callback exit only if a one-line reuse; else list it in the PR body as follow-up, do not widen. Typed input is never lost on a failed redirect (fall back to navigate('/')).
4. Account.tsx (~57): flag on: one navigation to the final area by reusing the existing redirect rule (r1AreaRedirect / legacyAccountPath in src/lib/accountRouting.ts and src/modules/organiser/shell/legacyPaths.ts), not a hard-coded /account/p3 (`?legacy=1` and the P3 flag must still work). Check `/account/continue` (SIGNED_IN_LANDING_PATH) and say in the PR body whether it adds a hop; fix only if one line.

## Tests (new files under tests/client/; fail on unfixed code first)
- sanitizeEventReturnUrl table (25+ rows incl. every case in item 1, plus valid `https://bachataluxlounge.bachatacalendar.co.uk/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64` -> same URL).
- sanitizeReturnTo existing tests untouched and green.
- Auth exit: valid event URL -> assign called; invalid -> navigate fallback; flag off -> today's behaviour.
- Account: organiser/dancer/teacher shapes reach their final path in ONE navigation (count = 1); flag off = old chain.
- Header href on subdomain vs www vs flag off.

## Rules
HTML entities in JSX. Files over 2 KB via scripts/safe-edit.py / safe-write.py. Run applicable CI steps locally. Size cap 5 files / 400 lines; if more is needed stop and say so in the PR body. PR body from ~/.claude/docs/pr-body-template.md, honest "Not verified" (cross-origin redirect not walked; Dell walk before release). Sign-in code: request deep independent review. Do not merge.
