# INVENTORY: switch-ON signed-out claim screen vs mockup D (S4 fix1)

Mockup: https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed section D, "Signed out" frame.
Page: `src/modules/teacher-claim/TeacherLinkClaimPage.tsx` (lines below are after this fix).
Shown only when `VITE_ENABLE_TEACHER_CLAIM_SIGNUP=true` AND signed out AND the link is open.

| # | Element (mockup D) | Exact copy | Data source | Page file:line | Status |
|---|---|---|---|---|---|
| 1 | Bar title, bold, line under | `Is this you?` | static | TeacherLinkClaimPage.tsx:85 | done (h1 styled as the mockup bar: 13px bold, 10px/14px padding, bottom border) |
| 2 | Bordered card, radius 10, padding 8, gap 10 | - | - | :86 | done |
| 3 | Dashed empty-photo circle, 38px, 2px dashed muted | - | static (no photo on an unclaimed teacher) | :87 | done |
| 4 | Bold name | `Carlos & Paz` | peek `display_name`; fallback `This teacher` | :89 | done |
| 5 | Muted 12px line | `Teacher · <City>` | peek `city` (teacherAdminClaimApi.ts:59, `str()` = trimmed string or null) | :90 | done; city missing/empty/non-string shows `Teacher` only |
| 6 | Muted text | `Create an account to take over this page. You can add your photo next.` | static | :100 | unchanged from #3262 |
| 7 | Primary button | `Create account` -> `/auth?mode=signup&returnTo=/claim/teacher-link/<token>` | token | :106 | unchanged |
| 8 | Ghost button | `I already have an account · Sign in` -> `/auth?mode=signin&returnTo=...` | token | :107 | unchanged |
| 9 | Small print | none in mockup D | - | - | none added |

States kept from #3262 (each has a test): loading, peek network error, used/revoked/expired/invalid, signed in (`This is me`, old heading + name, no card), email_unproven, taken, already_linked, rate_limited, thrown redeem, switch OFF (old heading + name + `Sign in with email code`, classes asserted).

## GAP
- G1: prod `peek_teacher_admin_claim_link_v1` does not return `city` today (read-only check of the function body, 2026-12-15). Until the admin PR adds it, every card shows `Teacher`. No code change needed when it lands.
- G2: buttons keep the site's 48px tap height and `rounded-xl` instead of the mockup's 10px padding / 8px radius (CLAUDE.md tap-target rule; the brief changes only the h1 + name lines).

Coverage: 9 of 9 mockup elements present (2 gaps noted, neither blocks).

## PR #3262 body for fix1 (worker cannot run gh; owner pastes; both body checks exit 0)

Create account on the admin teacher claim link, behind `VITE_ENABLE_TEACHER_CLAIM_SIGNUP` (off). fix1: the signed-out screen now matches mockup D (card, dashed empty-photo circle, name, `Teacher · <city>`), `.env.example` gets the switch line, and a test checks that a new account comes back to the claim link.

Preview: not available. The Vercel API is blocked by this worker's network policy, so the owner needs to take the preview URL from the PR's Vercel check.

## Verified on real data
- Shapes surveyed: read-only SELECT on prod. `peek_teacher_admin_claim_link_v1` does not return `city` today, so the card shows `Teacher` until the admin PR lands. Covered shapes: city present, null, empty string, non-string. From #3262: a new sign-up leaves no claimed stub (auth.users trigger plus 155 auto_stub rows).
- Checks run: vitest src/modules/teacher-claim (54 passed), `npm run typecheck` (0 errors), `npm run check:mojibake` (clean).
- NOT verified: preview deploy URL (Vercel API blocked by the network policy); live sign-up round trip with a real new account and email code; for a new account to come back to the claim link, `VITE_ENABLE_ORGANISER_SELF_SERVE` must be on (shouldHonorReturnTo returns false for a sign-up when it is off, and that switch's prod value was not checked); `npm run pre-ship`; CI checks on this head.
## Phone QA
- Sizes checked: 390x844 on local vite, switch ON, signed out, peek mocked with city Madrid and city null; no sideways scroll (scrollWidth 390).
- Walked: signed-out open link card against mockup D (bar title, card, dashed circle, name, Teacher · Madrid / Teacher, copy, two buttons).
- Not verified: the other states in a browser (they are covered by tests); preview deploy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCTEfBb3hfGe1x3RM1

## Hand-off
- Done: items 1-4 of the brief; head before this doc commit c40ee6d.
- tsc run on c40ee6d (`npm run typecheck`): 0 errors in branch files.
- Left: preview URL and PR body update (needs owner: Vercel API and gh blocked here); CI per job not read (no gh api allowed).
