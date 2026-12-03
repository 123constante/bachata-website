# HANDOVER: signin-hint-s2 (PR2 of 2)

Branch: claude/signin-hint-s2. Code head: 1818858. Ticket dt_8fe44d0c095e.

## Done
- Brief items 1-4 behind flag `signinHint` (default OFF; flag line already present from PR1).
- Tests: tests/client/signinHintReturnUrl.test.tsx (sanitizer table 40+ rows, reserved list equality, header href subdomain / refused host / www / flag off), tests/client/signinHintExits.test.tsx (Auth exit assign / fallback / unsafe / relative / flag off / Continue browsing; Account landing one navigation per shape, legacy and sticky legacy). Red-first proven (57 of 65 failed on unfixed code).
- One /code-review round (high). Fixed: tabs + Continue browsing keep the event URL, header uses the sanitizer's host rule, label rule = server's [a-z0-9]+, real list-equality test.
- tsc run on 1818858: 0 errors in branch files.
- /account/continue adds no hop (organiser side already uses ORGANISER_AREA_HOME_PATH).

## Left / next steps
- PR NOT opened: this worker was told never to run gh api (gh pr is refused here). Owner/orchestrator: open a PR from claude/signin-hint-s2 to main with the body below (both PR-body checks exit 0 on it). Request a deep independent review (sign-in code, per brief).
- Follow-up PR: code / magic-link sign-in exit (AuthCallback.tsx) to return to the event -- see body.
- Follow-up nit: move the sticky legacy key 'organiser.legacyArea' to src/lib/organiserAreaHome.ts so Account.tsx and OrganiserRoutes share it.
- Preview URL: needs owner (api.vercel.com blocked by sandbox proxy).
- Real walk on bachataluxlounge.bachatacalendar.co.uk with VITE_ENABLE_SIGNIN_HINT=true (Dell walk) before release.

## PR body
## Summary
PR2 of 2 of the signin-hint arc (brief `docs/briefs/BRIEF-signin-hint-s2.md` on `brief/signin-hint-s2`). Flag `signinHint` (`VITE_ENABLE_SIGNIN_HINT === 'true'`, already present from PR1, default OFF). Flag off = byte-identical behaviour.

- `src/lib/authRouting.ts`: NEW `sanitizeEventReturnUrl(raw)`. Accepts only `https://<label>.bachatacalendar.co.uk/...` typed exactly in canonical form: https only, no credentials, no `@`, no port, no backslash/whitespace/control chars, one label not in the reserved list, the raw text must name the host verbatim (so `%2e`, upper case and other parser-folded tricks fail). Path + query kept, hash dropped. `sanitizeReturnTo` is untouched.
- `GlobalHeader.tsx`: flag on + event subdomain: Sign in href carries the full event URL (`returnTo=https%3A%2F%2F<label>...`), built through the same sanitizer; any host it refuses keeps today's `buildSignInHref`.
- `Auth.tsx`: flag on + valid event URL: the already-signed-in effect leaves with `window.location.assign(url)` (via `leaveForEvent`; a throwing assign falls back to `navigate('/')`). The Sign in / Create account tabs and "Continue browsing" keep / use the event URL (review r1 finding).
- `Account.tsx`: flag on: an organiser on `/account` lands on the final area in ONE navigation by asking the existing `r1AreaRedirect` rule (P3 home while P3 is live, R1 home otherwise; `?legacy=1` and the tab's sticky legacy choice still reach R1 while the window is open). Flag off: the old `/account` -> `/account/o` -> `/account/p3` chain.
- `/account/continue` (SIGNED_IN_LANDING_PATH): adds NO hop -- its organiser side already uses `ORGANISER_AREA_HOME_PATH` (P3 home directly, `useProfileSides.ts:74`).

## Deviations from the brief (said here as the brief asks)
- Label rule is `[a-z0-9]+`, not the brief's `[a-z0-9-]+`: it matches the server's `parseEventHost` LABEL_RE, so a hyphenated host is never served as an event and must not be a redirect target (review r1 finding). Test asserts every accepted URL parses as an event host.
- Size: 6 files (4 source + the 2 test files the brief allows), 444 added lines; source is ~110 lines, the rest is the 40+-row sanitizer table and the exit/landing matrices the brief asked for. Over the 400-line cap because of tests only.
- Sticky-legacy sessionStorage key `organiser.legacyArea` is restated in Account.tsx (exporting it from OrganiserRoutes / organiserAreaHome would be a 7th file). Follow-up: move it to `src/lib/organiserAreaHome.ts`.

## Follow-up (NOT in this PR -- would widen it)
- **Code / magic-link sign-in from an event subdomain does not yet return to the event.** That exit is `/auth/callback` (`AuthCallback.tsx`, not in the brief's file list): `continueToCallback` and `emailRedirectTo` forward only the relative `explicitReturnTo`, and AuthCallback only accepts `sanitizeReturnTo`. Needs: pass the event URL as its own param (or sessionStorage) and have AuthCallback's `land()` call `leaveForEvent` when it passes `sanitizeEventReturnUrl`. Today this PR fixes the already-signed-in case, the tabs and Continue browsing only.

## Verified on real data
- Shapes surveyed: host-label shape -- served event labels are `[a-z0-9]+` by the server's own parser (`app/lib/eventSubdomain.ts` LABEL_RE), so the stricter label rule refuses no real event; the brief's real event URL `https://bachataluxlounge.bachatacalendar.co.uk/?occurrenceId=369b2eea-...` passes unchanged. Account shapes (organiser / open access request / dancer / teacher-without-organiser / `?o=` / `?legacy=1` / sticky legacy) via the shared `dancerBackend` fixtures. A read-only DB count of labels was attempted and failed on a wrong table name; not re-run.
- Checks run: new tests red-first on unfixed code (57 of 65 failed), then green (71/71 in the two new files); vitest over tests/client, src/pages, src/lib, src/components, app: 394 files / 8993 tests pass; `tsc --noEmit -p .`: 0 errors in branch files; `check:mojibake`, `check:wallclock-brand`, `check:legacy-tables`, `check:dancer-area-isolation`, `check:chunk-cycles` pass; `build` passes. `lint:architecture`, `check:rpc-typing`, `check:onboarding-write-doors`, `check:lazy-route-css`, `check:bundle-budget` fail locally on files this PR does not touch; bundle-budget numbers are identical on a clean `origin/main` build here (home 215.8 KB, event 389.3 KB), i.e. a local-env difference, not this diff. One independent `/code-review` round (high): 2 important + 4 nits; fixed both in-scope importants' parts (tabs, Continue browsing) and 3 nits; the callback exit is the follow-up above.
- NOT verified: the cross-origin redirect www -> event subdomain on a real deploy (local https subdomain not available); the header on a real event subdomain (local Vite refused the mapped host, 403) -- covered by unit tests only; PR checks on GitHub (no PR opened by this worker); Dell walk before release.

## Phone QA
- Sizes checked: 390x844 (Playwright, local dev, flags VITE_ENABLE_SIGNIN_HINT=true + VITE_ENABLE_ORGANISER_SELF_SERVE=true).
- Walked: www `/auth?mode=signin&returnTo=<event URL>` signed out -- screen unchanged, Create account tab keeps the event returnTo in its URL, Continue browsing requests exactly the event URL.
- Not verified: header Sign in on a live event subdomain, signed-in auto-return on a real deploy, `/account` one-hop on a real organiser login.

Preview URL: needs owner -- VERCEL_TOKEN is set but api.vercel.com is blocked by this sandbox's network proxy; the preview for branch `claude/signin-hint-s2` builds on every push.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiATAdkNV6ihK4UZF4c
