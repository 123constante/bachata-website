# BRIEF: ticketing rebuild slice 0, Website half (typing never lost, one status map)

Repo: Website. Branch: claude/tix-s0-website. One PR. No new switch (nothing new is visible, see Scope).
Size: 5 files, 400 lines max. If more is needed, stop and say so in the PR body.
Plan: https://claude.ai/artifact/1ZDTzPc9LR9Vaezfu57GKE (v3, slice 0). Owner said "build this" 2026-12-02.

## Problem
1. Typing is lost. `src/modules/organiser/p3/v2/TicketsV2.tsx:509` gives `<TicketSheetV2 key={...}>` a key that contains `summary.data?.ok ? String(sheetSold > 0) : 'loading'`. When the sales summary read finishes while the sheet is open, the key changes, the sheet remounts and every typed field resets. Any save error or slow read can do the same.
2. Ticket forms keep no draft on the phone. A reload or a dropped tab loses typed input.
3. Status words are spread out: ticket statuses (`TICKET_STATUSES`, tones, `MOVE_LABEL` in `src/modules/organiser/tickets/ticketModel.ts`), order tags (`ORDER_TAG`, `orderTag`, `orderTagFor`, part refunded) and copies in `src/modules/organiser/p3/tickets/model.ts`, `p3/v2/copy.ts` and other screens.

## Change
1. KEY FIX: the sheet key must not change while the sheet is open because a read finished. Key on `ticketOpen` only (plus whatever truly means "a different ticket"). The sold count is passed as a prop and read live; check `TicketSheetV2` uses `soldKnown`/`soldMax`/`soldAll` as props, not as initial state captured once (if captured once, re-derive them without resetting typed fields).
2. DRAFT COPY: in `TicketSheetV2.tsx` keep typed name, price, free flag, quantity, early birds in `localStorage` under a key per (series id, ticket id or 'new'). Restore on open when present and the server row is unchanged; clear on successful save and on Cancel. Every read/write inside try/catch (private windows throw). Never overwrite what is already typed. Small hook in its own file `src/modules/organiser/p3/v2/useTicketDraft.ts`.
3. STATUS MAP (module only, not yet wired into screens): add `src/modules/organiser/tickets/ticketStatus.ts` exporting ONE map each:
   - ticket: `Not on sale` (draft, paused), `On sale`, `Sold out`, `Ended` (closed), each with a one-line reason string and a tone;
   - order: Paid, Waiting, Refunded, Part refunded, Disputed, Expired.
   Existing `ORDER_TAG`/`orderTag`/`orderTagFor` in `ticketModel.ts` re-export from the new module so behaviour of today's screens is byte-identical. Do NOT change any word a screen shows today in this PR (that is slice 1). Use `&mdash;`-style entities in JSX only; this module is plain strings.

## Scope
Visible behaviour change: only that typed input survives (bug fix). No flag needed. Do NOT touch: buyer picker, checkout, door, orders screens, Stripe, the p3/new/model.ts go-live copy.

## Tests (must fail on unfixed code first)
- Component: open sheet, type a name, resolve the summary read (loading to ok), name still typed and sheet not remounted. Run the same test against unfixed code and show it fails.
- Draft: type, unmount, remount same ticket: values restored; successful save clears; localStorage throwing does not crash; a different ticket id gets no draft.
- Status map: table-driven vitest for every ticket status and every order status incl. unknown value and part refund; `orderTag` outputs equal the old outputs for paid, refunded, disputed.
- Run existing: `src/modules/organiser/tickets/__tests__`, `src/modules/organiser/p3/tickets/__tests__`, v2 tests. New test files under tests/client/ or the module's `__tests__`, not `src/pages/__tests__`.

## Rules
HTML entities in JSX, not raw unicode punctuation. Source files over 2 KB via scripts/safe-edit.py / safe-write.py. Run the CI steps that apply (test:unit for touched files, lint, `npm run pre-ship`). PR body from ~/.claude/docs/pr-body-template.md with a "Verified on real data" block and an honest "Not verified" (no browser walk unless you did one). Do not merge.

## Inventory first (before any code)
Write `docs/briefs/INVENTORY-tix-s0.md` (the INVENTORY.md for this job) BEFORE building: every ticket status word, order status word and sheet field/state/option from the admin app, the current Website and the public page, each cited file:line, GAPs listed (a word with two spellings, a screen with its own copy). End with a coverage count (words found / words mapped in the new map). Then build.
