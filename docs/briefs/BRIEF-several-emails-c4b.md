# Several emails C4b: Tickets tab entry to the add-email screens

Brief-version: 2
Branch: claude/several-emails-c4b
Size: 4 files, 200 lines
Design: mockup v4 https://claude.ai/artifact/DrhKeYymWyYHMTQMbcGtxE screen 21 (values below; frozen).

Repo 123constante/bachata-website, base fresh origin/main. Never run `gh api`.

## What main lacks
- A tickets-tab link that opens the full-screen add-email flow; today `AccountLinkPanel` opens its own bottom sheet -- grep: TicketsEmailEntry

## Files
- `src/modules/dancer-app/screens/tickets/TicketsEmailEntry.tsx` (new)
- `src/modules/dancer-app/screens/tickets/__tests__/ticketsEmailEntry.test.tsx` (new)
- `src/modules/dancer-app/screens/tickets/TicketsScreen.tsx` (mount only)
- `src/modules/dancer-app/screens/me/MeScreen.tsx` (mount only)

## What to build
0. Write INVENTORY.md first: every string, state and control below, each with file:line or GAP, and report the coverage count (X of Y). Paste it in the PR body.

Switch `flags.severalEmails` (exists, OFF). OFF = both screens exactly as today: `AccountLinkPanel`, no new request, `TicketsEmailEntry` loaded with `lazy()` only when ON. ON = `TicketsEmailEntry` takes the place of `AccountLinkPanel` at both mount points; keep the existing gates around them (`BUYER_ONBOARDING_ENABLED`, `POSTPAY_TICKETS_TAB_ENABLED`) unchanged and pass the same `onLinked` / `orderInView`.

TicketsEmailEntry:
- Query `fetchSigninEmails` with `signinEmailsKey(user.id)` from `@/lib/signinEmails`.
- `disabled` (server switch off): render today's `AccountLinkPanel` with the same props.
- ok and total emails (main + added) < max_emails: one underlined button "Have tickets under another email? Add it", 13px, muted, transparent, no border, min-h 44 (use the existing `dt-quiet-link` class if it gives that).
- ok and at max, or loading: render nothing.
- error: 13px "Couldn't check your emails." and a "Try again" button that refetches.
- Tap: open `AddEmail` from `@/components/account/AddEmail` with `lazy()` (same props SignInEmails passes: `onListChanged`, `onClose(refetch)`), with a boundary and a retry line if the chunk fails. On list change or close with refetch: invalidate the query and call `onLinked()`.
- `AddEmail` uses `.org-theme` tokens: import `@/modules/organiser/theme.css` in this new file so the dialog is styled inside the dancer app. Check the dancer-app css does not leak into the dialog's inputs and buttons; say what you checked.
Do not edit AddEmail, SignInEmails or AccountSettings (another worker is editing the last two).

## Tests
Table: flag OFF renders AccountLinkPanel and calls no signin RPC; ON: disabled falls back; 0 added shows button; at max nothing; error then retry; tap opens the dialog; close with refetch calls onLinked once. Existing tickets and Me tests stay green.

## Done
tsc 0 new errors, those tests green, `npm run build` ok, `check:knip`, `check:mojibake`, `check:bundle-budget` main vs head with switch OFF same. No non-ASCII in source. PR body from the template with a "Not verified" line and any visible difference from the values above.
