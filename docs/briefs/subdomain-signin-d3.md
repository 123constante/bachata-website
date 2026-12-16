# Brief: Subdomain sign-in D, fix round 1 after independent review (switch signinHint, off)
Brief-version: 2
Branch: claude/subdomain-signin-d
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation on the SAME branch and PR (#3318, slices 1 and 2 pushed, head ffe6640).
Size: 4 files, 40 lines
Design: https://claude.ai/artifact/Hc9mL7gLRA6VMwCSs5M5da (frozen; no visible change in this round)

## Goal
Independent review failed #3318 for 2 reasons. Fix both, nothing else.

## What main lacks
- dancer-home account target for the hint -- grep: WWW_DANCER_HOME_URL

## Files
- src/lib/signedInHint.ts
- src/lib/__tests__/signedInHintHook.test.tsx
- src/modules/tickets/__tests__/ticketsHintNote.test.tsx
- any other test that expects WWW_ACCOUNT_URL (grep first)

## What to build
1. Account target: plan says the Account row (menus AND header, one shared target via the hook's `accountHref`) goes to www DANCER home, NOT `/account` (that sends organisers to the organiser dashboard). In signedInHint.ts replace `WWW_ACCOUNT_URL` with `WWW_DANCER_HOME_URL = \`https://www.${SITE_DOMAIN}${DANCER_HOME_PATH}\`` (DANCER_HOME_PATH = '/account/dancer', import from src/lib/accountRouting.ts; avoid a circular import, check). `accountHref` returns it. NOT exported (knip). Update tests that expected the old URL (signedInHintHook.test.tsx:~124).
2. knip red: `WWW_ACCOUNT_URL` and `currentHost` exports in signedInHint.ts are unused outside the file: remove both `export` keywords (currentHost stays as a plain function). Do NOT touch the knip baseline. Run `npx knip` or the repo's check:exports step locally if it exists.
3. Weak test: in ticketsHintNote.test.tsx the "returns to the event" test must assert the full decoded returnTo equals `https://<sub-host>/event/e1` (path included), and the flag-off row must assert href equals today's `buildSignInHref(...)` value.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed. No new flag. Flag off behaviour must stay identical.

## Done when
One push; PR #3318 body kept (both sections); all CI jobs green incl. knip; per-job CI table in PR body; last commit subject ends with the [worker-done ...] marker.
