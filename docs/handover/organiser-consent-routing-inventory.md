# INVENTORY: organiser consent, organiser+teacher landing, stale Resend (P563, P488, P533)

Written before building, against origin/main a603c37. Admin app: no admin screen reads or writes
any of these three; the server side is `accept_terms_v1` (admin migrations, idempotent per kind+version)
and the resend RPC behind `resendClassInvite` (`src/modules/organiser/p3/v2/ClassInvites.tsx`).

## A. P563 -- terms consent on /start-organiser

| # | Item | Where | Note |
|---|---|---|---|
| A1 | `acceptTerms()` -- RPC `accept_terms_v1(p_kind 'terms_privacy', p_version TERMS_VERSION)`, 2.5 s timeout, resolves false, never throws | src/lib/termsConsent.ts:23 | server idempotent: "already accepted" = no error |
| A2 | Legal line copy + links (TERMS_PATH, PRIVACY_PATH) | src/pages/Auth.tsx:730-733, :780-783 | `data-testid="auth-consent"` |
| A3 | Auth.tsx records on typed code | src/pages/Auth.tsx:526-541 | sets sessionStorage `terms_recorded_this_signup` |
| A4 | AuthCallback records on `mode=signup` or poster flag | src/pages/AuthCallback.tsx:357-364 | /start-organiser's link has NO `mode` param -> not recorded today |
| A5 | /start-organiser email step (no line today) | src/modules/organiser/self-signup/SelfSignupPage.tsx:353-360 | GAP: no consent line |
| A6 | Code step, `EmailCodeProof createUser`, `onProven` -> who | SelfSignupPage.tsx:343-351 | proof path 1 (typed code) |
| A7 | Emailed link: `emailRedirectTo /auth/callback?returnTo=/start-organiser` | src/modules/organiser/shared/components/EmailCodeProof.tsx:75 | proof path 2 (link -> callback -> back to /start-organiser signed in) |
| A8 | Signed in on arrival -> skip to who | SelfSignupPage.tsx:161-163 | also catches path 2 |
| A9 | Wrong code typed | EmailCodeProof.tsx:117-135 | `onProven` not called |

Entry paths to /start-organiser: direct URL (unlisted, flag `organiser_onboarding_v2`), route
src/components/AnimatedRoutes.tsx:301, the Finish-profile return (`finishProfileHref(START_ORGANISER_PATH)`,
SelfSignupPage.tsx:59), the emailed link's returnTo (A7). Signed in already = never sees the email step
(A8), so never sees the line.

GAPs: A5 (no line), A4 (link path records nothing), A6 (typed path records nothing). A link opened in a
different browser carries no proof this browser showed the line (see handover).

## B. P488 -- signupIntentLanding

| # | Item | Where | Roles it can pass |
|---|---|---|---|
| B1 | `signupIntentLanding` | src/lib/auth-otp-routing.ts:452-462 | any subset of dancer/organiser/teacher/dj, or null |
| B2 | AuthCallback normal path: `todays = claimPath ?? landingPathAfterAuth(role 'organiser' when organiserSignup)` | src/pages/AuthCallback.tsx:443-445 | roles from sign-up metadata/storage; organiser in roles -> `todays` IS the organiser setup (newOrganiserLanding) |
| B3 | AuthCallback explicit-leave fallback: `todays: claimPath ?? "/"` | src/pages/AuthCallback.tsx:206 | refs; null until read. Reached only after a returnTo/claim decision |
| B4 | OnboardingV3 poster end: `todays: end` (onboardingEnd(rawReturnTo), the DANCER default) | src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx:356-366 | `profile.buyer_roles` (picked on step 1) |
| B5 | Done-screen label for the organiser setup | src/lib/accountRouting.ts:316 | "Next: set up your organiser page" |

GAP B1: Organiser+Teacher (no seat) -> teacher area. GAP B4: `todays` for the poster is the dancer
Home, NOT the organiser setup, for Organiser, Organiser+Teacher and Organiser+DJ.

## C. P533 -- Resend replies

State: `seq`, `delivered` map, `rs.queue/busyId/error` (src/modules/organiser/p3/r4/useR4Jobs.ts:89-101);
startResend :123-152; timeout `SAVE_TIMEOUT_MS` clears busy so a second Resend may start.

Orders of two Resends A (older) then B (newer), after A timed out:
| # | Order | main | wanted |
|---|---|---|---|
| C1 | A ok, then B ok | A shown, then replaced by B | A held; B shown |
| C2 | B ok, then A ok | B shown; A dropped (delivered) | same |
| C3 | A ok, then B fails | A shown (its link IS live) | A held, then shown once B fails; error shown; Resend works |
| C4 | B fails, then A ok | A shown | same |
| C5 | A ok, B never answers | A shown (stale if B landed) | A held; person can Resend again (C) |
| C6 | A fails, B ok | B shown | same |
| C7 | sign-out between | dropped (owner) | same |

GAP: C1, C3, C5 on main show a link a newer send may have replaced.

Coverage: A 9 items, B 5, C 7 = 21.

## Fix round 1: the Resend outcomes (brief `BRIEF-consent-routing-fix1.md`)

Admin app: no admin screen calls or shows a Resend (server only: `organiser_class_invite_resend_v1`).

| # | Outcome / state | Website (file:line) | Note |
|---|---|---|---|
| F1 | Success: ready sheet with the new link | useR4Jobs.ts:159-175; src/modules/organiser/p3/v2/ClassInvites.tsx:178-192; src/modules/organiser/p3/r4/R4Home.tsx:126-130 | only Home match (useR4Jobs) holds older replies |
| F2 | Closed (`permission_denied: invite_closed`): `CLOSED_COPY`, waiting list re-read | ClassInvites.tsx:47-51, :195; useR4Jobs.ts:179-186, :206 | fixed here: a held or later older link is dropped (`resendClosedDropsHeld`, useR4Jobs.ts:108) |
| F3 | Closed after the time limit: the "no reply" line is replaced by `CLOSED_COPY` | useR4Jobs.ts:181-185 | |
| F4 | Signed out: `SESSION_ENDED` | ClassInvites.tsx:52 | unchanged |
| F5 | Time limit or offline: `NO_REPLY_COPY` | ClassInvites.tsx:53 | GAP: the server may have acted; the app cannot tell |
| F6 | Any other refusal: `FAIL_COPY` | ClassInvites.tsx:54 | unchanged; releases a held older link |
| F7 | Public page, dead invite (`invite_invalid/closed/revoked/expired`): "This link doesn't work any more" | src/modules/class-join/ClassJoinPage.tsx:22, :66, :137-144 | unchanged |
| F8 | `R4Home.tsx` (older Home) Resend: error text only, no re-read on closed, no held replies | R4Home.tsx:131-133 | GAP, outside this fix |

Coverage: 8 items. F1-F3 covered by r4ResendSuperseded.test.tsx (closed: 3 cases), F4-F7 unchanged, F8 a listed GAP.
