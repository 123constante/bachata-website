# Brief: extra date S3c web-b: change price and times before adding (flag organiserExtraDate, off)
Brief-version: 1
Branch: claude/extra-date-s3c-web-b
Lane: careful, Sonnet. Repo 123constante/bachata-website. Base main (web-a #3167 is merged). Open ONE PR.
Size: 5 files, 400 lines
Design: docs/design/extra-date/ on branch brief/extra-date-s3b (04-price-sheet, 03-price-change, 02-form-pre-filled). Copy sizes, colours and texts exactly (px, not rem). Write &middot;, &lsaquo; and &pound; as HTML entities in JSX.

Never run `gh api` (it hangs on a permission prompt here). Read files with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.

## Goal
On the "Add a date" form the organiser can set the door price, the online ticket price and the session times for that one date before tapping Add.

## What main lacks
- the Price box and the session blocks on the form are read only -- grep: ticket.night_price

## Files
- src/modules/organiser/p3/v2/AddDateForm.tsx
- src/modules/organiser/p3/v2/addDate.css
- src/modules/organiser/p3/v2/__tests__/addDateForm.test.tsx
- src/modules/organiser/p3/shared/addDate.ts
- one new small file beside the form (price sheet), only if needed

## Server (already live)
`owner_add_date_v1(p_envelope, p_date_commands)` runs every change in the same transaction as the add. New item:
`{ kind: 'ticket.night_price', payload: { ticket_type_id, price_pence } }`
- price_pence: whole number, 1 to 1000000. ticket_type_id: a paid one-night ticket of this series. At most 10 items.
- To keep the usual price send NO price item.
- A refusal adds no date. error.message starts with: not_owner_or_admin | wrong_night | not_night_ticket | night_past | not_paid_ticket | invalid_price | not_found | invalid_payload, then `: ticket.night_price ...`.
- A replayed call returns `idempotent_replay: true` and does NOT set the price again.
The other items are the ones addDate.ts already builds (occurrence.set_time, occurrence.set_override). Check how NightBody.tsx and PriceSheet.tsx `NightPriceSheet` write door price (an override) and session times (session delta) and use the same kinds and shapes. If owner_add_date_v1 does not accept a kind you need, stop and report it: do not work around it.

## What to build
0. First write the inventory INTO THE PR BODY: every field, state and option of price and times, each with file:line; report coverage (items covered / total) at the end.
1. The Price box becomes a button and opens a sheet exactly as 04-price-sheet (door price, online price, "For <weekday> <date> only.", Done). No online field when there is no paid online ticket, or the person cannot handle money. More than one paid online ticket type: one labelled field each.
2. The session blocks become buttons and open the existing night time editor (reuse it; do not copy it).
3. Changes stay local until Add. A value equal to the usual one sends nothing. Changed box shows the same "changed" look web-a added, with a way back to usual.
4. Money typed input: accept "8", "8.50"; refuse empty, 0, letters, more than 2 decimals, with a plain message beside the field. Pence are computed without float error.
5. Each price refusal above shows a plain sentence on the form; nothing typed is lost; the date is not shown as added.
6. Overrides survive errors, date change and the sign-in trip, like web-a. Any change to price or times makes a new idempotency key.
7. If the answer is `idempotent_replay: true` and a price was sent, do not claim the price was set: show the added state without a price claim.

## Also fix (review of #3167, N1 and N2)
8. Deleting all description text and tapping Done currently shows "No description" but the date gets the usual text (AddDateForm.tsx:229; the server stores null = inherit). Fix in the form: an empty description removes the override, the box shows "Same as usual".
9. A new-venue save that finishes after the phone Back button must not apply (AddDateForm.tsx:136, :222-228).
Test both against the unfixed code first.

## Tests
Table-driven: each field untouched / changed / back to usual and the exact request arguments; pence conversion; each refusal code; replay; override survives a failed send and a remount; flag off renders nothing.

## Do NOT touch
The density-exempt calendar files, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` shows no error in the branch files (the merge gate type-checks; CI does not). Walk at 390x844 with mocked or prod-shaped data; PR body keeps "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and gets "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); every CI step that applies is green, knip included.
