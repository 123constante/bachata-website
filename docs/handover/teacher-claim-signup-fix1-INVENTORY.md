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
