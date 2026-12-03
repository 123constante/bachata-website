# BRIEF: signed-in hint on event subdomains (PR1 of 2, header never shows a false "Sign in")

Repo: Website. Branch: claude/signin-hint-s1. One PR. New switch `signinHint` in src/lib/featureFlags.ts (env VITE_ENABLE_SIGNIN_HINT === 'true'), default OFF.
Size: 5 files, 260 lines max (new src/lib/signedInHint.ts, src/components/GlobalHeader.tsx, src/hooks/useAuth.tsx or src/lib/authResolution.ts for set/clear, src/lib/featureFlags.ts, 1-2 test files).
Design: owner-picked options page https://claude.ai/artifact/Rvvn2yAeWjeRKvvpqzvjic (Fix 1 A, Fix 2, Fix 3); no new screen, the header Account icon reuses the existing one (mockup: none needed, see DESIGN-REGISTRY header row).
Owner words: "Seamless sign-in journeys: subdomain false Sign in, extra hops to dashboard." Owner clicks 2026-12-03: unknown state = show LAST KNOWN state on this phone; hint is a non-secret note, NOT a shared session (Fix 1 option A, owner chose).

## Problem (measured on the live site, 390x844, signed-in test account)
Event pages live on https://<name>.bachatacalendar.co.uk. The Supabase session is in localStorage (src/integrations/supabase/client.ts), which is per origin, so the subdomain has no session and GlobalHeader (src/components/GlobalHeader.tsx ~lines 96-106: `showAccount`, `showSignIn`) shows "Sign in" to a signed-in person. Header says Sign in at 0.4s on the subdomain; on www it is correct.

## Change (flag on only; flag off = byte-identical behaviour)
1. New src/lib/signedInHint.ts: cookie name `bc_hint`, value `1`, `Domain=.bachatacalendar.co.uk` ONLY when location.hostname ends with `.bachatacalendar.co.uk` or equals `bachatacalendar.co.uk` (exact suffix check, never a regex that `x.bachatacalendar.co.uk.evil.com` passes); on any other host (localhost, vercel previews) use a host-only cookie. `Path=/; SameSite=Lax; Secure` on https; Max-Age 90 days. Functions setSignedInHint(), clearSignedInHint(), hasSignedInHint(); all try/catch, safe when document is undefined. The cookie holds NO token, id or email. Do NOT touch viewerSession.ts (its writeCookie is private and for the viewer id).
2. Set/clear: where auth state resolves (src/lib/authResolution.ts onAuthStateChange `apply`, or AuthContext in src/hooks/useAuth.tsx): real session (not is_anonymous) -> setSignedInHint(); event SIGNED_OUT or a RESOLVED null session on a host that owns the session (www/apex/previews, i.e. NOT an event subdomain) -> clearSignedInHint(). On an event subdomain a null session must NOT clear the hint (the subdomain never has the session).
3. GlobalHeader: flag on, on an event subdomain (hostname ends `.bachatacalendar.co.uk`, label not www) with no `user`: if hasSignedInHint() show the existing Account icon (same markup and size as `showAccount`) linking to https://www.bachatacalendar.co.uk/account (www owns the session; PR2 makes the sign-in return trip land back on the event). If no hint show "Sign in" as today. With the hint set show the Account icon even before authStatus is 'ready'. www behaviour unchanged.
4. Never show "Sign in" to someone with the hint on a subdomain. A stale hint (signed out elsewhere): Account tap lands on www, which shows the normal sign-in page; accepted.

## Tests (new files under tests/client/, NOT src/pages/__tests__; must fail on unfixed code first)
- table: host x hint x user x authStatus x flag -> expected header control (Account / Sign in / none). Flag off = unchanged for every row.
- signedInHint: domain attr only for exact bachatacalendar.co.uk hosts; `x.bachatacalendar.co.uk.evil.com`, `evilbachatacalendar.co.uk` get host-only; document undefined and cookie-blocked do not throw; value never contains token/email.
- set/clear: signed in sets, SIGNED_OUT clears on www, null session on a subdomain does not clear.
- Run existing GlobalHeader tests and src/lib auth tests.

## Rules
HTML entities in JSX. Source files over 2 KB via scripts/safe-edit.py / safe-write.py. Run applicable CI steps locally (test:unit for touched files, lint, pre-ship). Size cap 5 files / 400 lines; if more is needed stop and say so in the PR body. PR body from ~/.claude/docs/pr-body-template.md with "Verified on real data" (honest "Not verified": cross-subdomain cookie not walked; the Dell walk does it before release). Do NOT edit sanitizeReturnTo, Auth.tsx, Account.tsx (PR2). Do not merge.
