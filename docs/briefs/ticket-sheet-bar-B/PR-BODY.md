## Summary
One-button sticky bar plus a small Directions / Calendar / Share row above the grid, and the B1 ticket page opening as a bottom sheet over the event page. Everything is behind `VITE_ENABLE_EVENT_SHEET_BAR` (off by default). With the flag off, nothing changes: the tests check that the picker's outer box keeps its classes, style and children, and that no row is rendered.

- Brief A: `flags.eventSheetBar`, `primaryKind.ts`, `EventQuickActions.tsx`, and the one-button bar (`onPrimaryKind`).
- Brief B:
  - `BentoPage.tsx` puts the quick row above `BentoGrid`. Directions is hidden when the bar's big button is already Directions. An ended or cancelled night shows Share only.
  - Under the flag, the bar gets `directionsUrl=null` on ended, cancelled and paused nights, so there is no big button (kind `none`).
  - `TicketPickerB1.tsx` becomes a sheet: dim backdrop, white panel from `top:10dvh` (10vh fallback), `rounded-t-[16px]`, max 430px wide. It slides up in 260ms; the slide is off under `prefers-reduced-motion`. A 40x5 grab handle shows on the pick stage only.
  - Closing on the pick stage: tap the backdrop, or drag down more than 80px on the handle or nav. Both go through `history.back()`, then popstate, then onClose, so the phone's Back closes the sheet, not the page. On the email and code stages a backdrop tap does nothing, so a typed email or code is never lost. Nothing new is stored.
  - Comment-only (P257): `featureFlags.ts` now says the B1 code is 8 digits, and `CodeBoxes.emptyDigits` documents that its default of 6 is for the account-link code only (Supabase sign-in hosts pass `OTP_CODE_LENGTH`). `EventTicketsPage.tsx` comment updated.

Preview: no URL. Vercel's API (`api.vercel.com`) and Supabase cannot be reached from the worker sandbox (proxy CONNECT 502), so the preview URL could not be read. Take it from the Vercel check on this PR.

## Verified on real data
- Shapes surveyed: read-only prod counts (2026-11-30). Live series: 58 with an outside link only, 17 with no tickets, 4 with our tickets (1 of them also has an outside link). Ticket type statuses seen on live, paused and archived series: on_sale, paused, draft, plus free (price 0) and per-night types. Ended series with no tickets: 24.
- Checks run: `tests/client/ticketLeadPage.matrix.test.tsx` mounts the real BentoPage. The row is checked for each shape: outside link only, no tickets, ours on sale, ours plus link, not open yet, sales closed, paused (with and without link), free, per-night, ended night, cancelled night, flag off. All 35 tests in that file pass. `ticketPickerB1.test.tsx` adds 6 sheet tests (33 pass). Event-page and tickets suites: 71 files, 1411 tests pass. `tsc --noEmit` is clean. `check:mojibake` passes. Lint chain: 32 of 36 links green. The 4 red links (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing) name no file this branch touches, and the same 4 were red for brief A.
- NOT verified: a real iPhone keyboard pass on the email and code stages (the orchestrator will do this after the PR). A real paid order with the flag on. The browser walk against live data, because the sandbox cannot reach Supabase or Vercel.

## Phone QA
- Sizes checked: 390x844 not walked in a browser. The local dev server could not load prod data (Supabase unreachable from the sandbox, SSR fetch failed), so the layout was checked only in jsdom matrix tests.
- Walked: none in a real browser. The flag is off by default, so production is unchanged until the owner turns it on.
- Not verified: the sheet's slide-up, the drag feel on touch, the dvh panel with the iPhone keyboard, the quick row's spacing on a phone. All of these need the owner's or orchestrator's phone pass on the preview with `VITE_ENABLE_EVENT_SHEET_BAR=true`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCCQvqjopQ4JFwarL4
