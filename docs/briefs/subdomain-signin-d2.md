# Brief: Subdomain sign-in D, slice 2: tickets note for a signed-in person on an event subdomain (switch signinHint, off)
Brief-version: 2
Branch: claude/subdomain-signin-d
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation on the SAME branch and PR (#3318, slice 1 already pushed). Do not touch slice 1 files.
Size: 3 files, 120 lines
Design: https://claude.ai/artifact/Hc9mL7gLRA6VMwCSs5M5da (frozen; spec JSON tix-new/tix-out/tix-old in docs/briefs/subdomain-signin-d-spec/ on branch brief/subdomain-signin-d)

## Goal
In the checkout Tickets area the guest note says "You are not signed in..." which is false for a person signed in on www (the session is not on the subdomain). With flag `signinHint` on, on an event subdomain, with the bc_hint cookie, show the new note instead. Everything else (flag off, no hint, www) = exactly as today.

## What main lacks
- extends: hint-aware guest note in the tickets area (hook useSignedInHint already exists on this branch from slice 1, src/lib/signedInHint.ts)

## Files
- src/modules/tickets/TicketsBlock.tsx
- src/modules/tickets/myTicketsModel.ts
- src/modules/tickets/__tests__/ticketsHintNote.test.tsx (new)

## What to build
1. myTicketsModel.ts TICKET_WHERE: add `guestNoteHint: "Tickets bought here come by email and won't show in My tickets yet."` (exact text, use &rsquo; rule only if the file already does; mojibake check must pass). Keep `guestNote` unchanged.
2. TicketsBlock.tsx: use `useSignedInHint(`${location.pathname}${location.search}`)`. Where `guest` is true and `hintAccount` is true: render `guestNoteHint` as the same <p data-testid="tickets-guest-note"> with NO sign-in link. Otherwise unchanged. The remaining guest "Sign in" link (no hint) uses the hook's `signInHref` so on an event subdomain it returns to the event (flag off / www = today's href).
3. Test table: flag on/off x hint on/off x subdomain/www x guest/signed-in -> note text and link present or absent; flag off = today's output exactly.

## Prototype checklist
- [ ] tix-new: note text exactly as in spec, same style as the tix-out note, no link
- [ ] tix-out: unchanged text, "Sign in" link kept
- [ ] tap that leaves the prototype = not done; end the handover with a TAP TABLE: button | destination | prototype/OLD
- [ ] element you cannot build: STOP and write it at the top of the handover

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, slice 1 files (signedInHint.ts, GlobalHeader.tsx, MenuSheet*.tsx), any file not listed under Files. No new flag.

## Done when
One push; update PR #3318 body (keep "## Verified on real data" and "## Phone QA" sections, both slices); tests green; per-job CI table in the PR body; last commit subject ends with the [worker-done ...] marker.
