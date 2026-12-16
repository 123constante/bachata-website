# Brief: Subdomain sign-in D, slice 1: Account row in both menus, event-return sign-in links (switch signinHint, off)
Brief-version: 2
Branch: claude/subdomain-signin-d
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR (slice 2 = tickets note, a continuation on the same branch).
Size: 5 files, 260 lines
Design: https://claude.ai/artifact/Hc9mL7gLRA6VMwCSs5M5da (frozen; spec JSON per case in docs/briefs/subdomain-signin-d-spec/ on the brief branch)

## Goal
Signed-in people look signed out on event subdomains (<label>.bachatacalendar.co.uk) because the session lives in www's localStorage. The existing flag `signinHint` (default OFF) already shows the header Account icon from the `bc_hint` cookie. Extend it: both menus show "Account" (not "Sign in") when the hint is on, and every "Sign in" link on an event subdomain returns to the event. Flag off, no hint, or www = exactly as today.

## What main lacks
- shared hook useSignedInHint in src/lib/signedInHint.ts -- grep: useSignedInHint

## Files
- src/lib/signedInHint.ts
- src/components/GlobalHeader.tsx
- src/modules/home-polish/MenuSheetV2.tsx
- src/modules/home-polish/MenuSheet.tsx
- src/lib/__tests__/signedInHintHook.test.tsx (new)

## What to build
1. Move the logic now inline in GlobalHeader.tsx (hintAccount effect, `eventHere`, signInHref) into ONE hook `useSignedInHint(here)` in src/lib/signedInHint.ts returning `{ hintAccount, signInHref, accountHref }`. Same rules: flag `signinHint` on, `isEventSubdomain(currentHost()) && hasSignedInHint()`, read after mount (server HTML and hydration agree), `sanitizeEventReturnUrl` for the return link. GlobalHeader uses the hook; its behaviour must not change (existing GlobalHeader tests stay green).
2. Account target (ONE place everywhere): the header's existing WWW_ACCOUNT_URL. The menu Account row on a subdomain uses the same absolute www URL, same tab (no new tab).
3. MenuSheetV2.tsx and MenuSheet.tsx: when `!user && hintAccount`, the top row reads "Account" (icon as the Account row in menu-new spec), links to accountHref, role stays signedOut otherwise. "My tickets" row unchanged. When flag off / no hint / www: unchanged.
4. Both menus: the "Sign in" link (today relative buildSignInHref) uses the hook's signInHref on an event subdomain so signing in returns to the event. Off / www: unchanged.
5. Test table (new file): flag on/off x hint on/off x session on/off x subdomain/www -> expected header/menu row text and href. Snapshot-style assertion that flag off = today's output for both menus.

## Prototype checklist
- [ ] menu-new: top row "Account" (accent style), "My tickets" second, Explore grid unchanged
- [ ] menu-out: top row "Sign in" unchanged
- [ ] menu-old is the bug: must NOT appear for hint-on on a subdomain
- [ ] any tap that leaves the prototype (old page) = not done; end the handover with a TAP TABLE: button | destination | prototype/OLD
- [ ] element you cannot build: STOP and write it at the top of the handover

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, TicketsBlock.tsx, myTicketsModel.ts (slice 2), any file not listed under Files. No new flag: reuse `signinHint`.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
