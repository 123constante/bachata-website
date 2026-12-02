# INVENTORY — sign-up step 1 fit (brief BRIEF-signin-polish-fit, PR3 after #2707)

Measured in Chromium at 390x640 CSS px against `react-router dev` (html font-size 13.57px, as on phones).
Before = main @ 1379e38 (owner phone: cards ~71px, Continue below the fold). After = this branch.

## Roles in SIGNUP_ROLE_OPTIONS (`src/lib/auth-otp-routing.ts:244`)
4 roles: dancer, organiser, teacher, dj. Under 5, so the one-column list applies (no 2-column grid).

## Step 1 elements (top to bottom)

| # | Element | Source | Before | After | Changed |
|---|---------|--------|--------|-------|---------|
| 1 | Focus header ("Not now", no logo on /auth) | `src/components/layout/FocusHeader.tsx:36` `h-[60px]` | 60 | 60 | no |
| 2 | Page top padding | `src/pages/Auth.tsx:605` | `pt-4` = 13.6 | `pt-[12px]` = 12 | yes |
| 3 | Logo | `Auth.tsx:614` | `w-14 h-14` = 47.5 (rem) | `w-[40px] h-[40px]` = 40 | yes |
| 4 | Title "Join the community" | `Auth.tsx:616` | 23.75 | 23.75 | no |
| 5 | Subtitle "Three quick steps..." | `Auth.tsx:620-624` | ~20 | hidden on step 1 only | yes |
| 6 | Tabs Sign in / Create account | `Auth.tsx:628` | 50.8 | 50.8 | no |
| 7 | Progress "Step 1 of 3" + bar | `Auth.tsx:657` | 25.4 | 25.4 | no |
| 8 | Card + step padding | `Auth.tsx:765,777` `p-[12px]` | 12 | 12 | no (already 12) |
| 9 | Card title + "Choose all that fit" | `Auth.tsx:778-781` | 50.4 | 50.4 | no |
| 10 | Role cards (x4) | `Auth.tsx:792` | `min-h-[56px]` + description line, ~71 each | `min-h-[48px]`, one line (icon 32px `:802`, title, tick 22px `:807`), 48 each, gap 8 | yes |
| 11 | Continue | `Auth.tsx:821` `h-[48px]`, not sticky | 48 | 48 | no |

## Gaps vs prototype (AB7LxKk4xq9guXLKBizC11, dark only)
- Colours: none changed (brief: already right on live).
- Role description: prototype list is one line per role; description now lives in the button's `title` + `aria-description` (no visible line).
- Page is still scrollable by 60px of empty space (`min-h-screen` + the 60px header spacer); all content incl. Continue is above the fold. Left as is: pre-existing, affects every step.

## Arithmetic at 390x640 (measured tops/bottoms)
header 60 + pad 12 + logo 40 + gap 3.4 + h1 23.75 + gap 10.2 + tabs 50.8 + gap 10.2 + progress 25.4 + gap 10.2 + card border/pad 13 + title 50.4 + gap 12 + roles (4x48 + 3x8 = 216) + gap 12 + Continue 48 = **Continue bottom at 597.3 px; card bottom 610.3 px <= 640**.

Coverage: 11 elements listed / 4 changed (padding, logo, step-1 subtitle, role cards).
