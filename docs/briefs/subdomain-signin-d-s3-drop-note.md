# Brief: Subdomain sign-in D, slice 3: drop the tickets guest note (owner click 2026-12-16)
Brief-version: 2
Branch: claude/subdomain-signin-d
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation on the same branch and PR (#3318).
Size: 4 files, about 130 lines removed
Design: https://claude.ai/artifact/Hc9mL7gLRA6VMwCSs5M5da (frozen; this slice only removes the tickets note, no screen change)

## Goal
Walk found the tickets guest note never shows on the live ticket page (TicketPickerB1 is on in prod; the note is only in the old TicketsBlock). Owner chose to ship D with only the menu Account row and event-return Sign in links. Remove the slice-2 note code so nothing unused ships.

## What main lacks
- nothing new; this slice only removes code -- grep: useSignedInHint

## Files
- src/modules/tickets/TicketsBlock.tsx
- src/modules/tickets/myTicketsModel.ts
- src/modules/tickets/__tests__/ticketsHintNote.test.tsx (delete)
- src/lib/signedInHint.ts (only if something becomes unused)

## What to build
1. TicketsBlock.tsx and myTicketsModel.ts: restore both files exactly to origin/main (`git checkout origin/main -- <file>`). Check `git diff origin/main -- src/modules/tickets` is empty afterwards.
2. Delete src/modules/tickets/__tests__/ticketsHintNote.test.tsx.
3. Keep useSignedInHint and its returned fields used by header and both menus. If an export or returned field is now unused anywhere (knip), remove it. Do not change header or menu behaviour.
4. Update the PR body: remove the tickets-note claim; in NOT verified say the tickets note was dropped because it never shows on the B1 picker.

## Do NOT touch
Everything else, calendar density-exempt files, supabase/**, scripts/**, workflows, .env*.

## Done when
Tests and knip green; `git diff origin/main --stat` shows no src/modules/tickets file; PR body updated; one push; last commit subject ends with the [worker-done ...] marker.
