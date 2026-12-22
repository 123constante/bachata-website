# Handover: page-details build (job 1 of 2: card and one-tap Save)

Ticket dt_7c282b97701b. Branch `claude/page-details-build`. Brief: `brief/page-details:docs/briefs/page-details.md` (Brief-version 2).

## Done
- `missingDetails.ts`, `PageCard.tsx`, `Meter.tsx` moved from `prototype/page-details/` unchanged (markup, sizes, colours, words).
- `draftModel.ts`: `saveOneField` / `oneFieldPatch` -- one RPC call carrying ONLY the typed key; Website/Instagram read the current `socials` from the server first and send all of them with the one change (WhatsApp kept). The "never a partial patch" header comment rewritten.
- `FieldSheet.tsx`: `tone` (dark default, light for card/field-link sheets), `onSave` (one-tap Save, full-width orange, Cancel below, error box, closes only on success, off while empty), `progress` (meter), `onTyped`. Photo: an uploaded file is reused on a retry after a failed save.
- `EditInPlaceLayer.tsx`: 'card' slot = PageCard over `pageDetails` (the one list, via `cardModel`'s custom prompted list); latched once shown (Website stays, then "Your page is complete." until you leave); `#complete-your-page` anchor scrolled to after the card renders; `?complete=<field>` opens that field's light sheet; one-tap Save writes + invalidates both page caches (public and own) and Home; an old draft of the same field is cleared before the call (so the editor never jumps to "Saved").
- `page/index.tsx`: the same card on /account/o/page, live pages only.
- `OrganiserProfile.tsx`: rule 18 -- the "Just getting started" box no longer asks for About when the layer is loaded (copy names the card).
- `parts.tsx` (outside the file list, needed): the old `CompleteCard` is dead after the swap and knip (CI) fails on it; removed.

## Left / next steps
- PR not opened: this worker may not use `gh` (no `gh api`, porcelain refused). Open a PR from `claude/page-details-build` with the body below.
- Job 2 (dashboard row) not built, per brief. It should link to `/organisers/<slug>#complete-your-page` and read `pageDetails` from `missingDetails.ts`.
- Pre-existing, not fixed here (outside brief): the bar's Save (`saveDrafts`) re-sends `socials` with only instagram/website/facebook, so it drops a stored `socials.whatsapp` (11 of 53 seated organisers have one).

## Checks (local)
| job / step | result |
|---|---|
| unit (vitest, full) | 41701 passed; 17 failed in 5 files (integrityCouldNotRun, occurrenceProgram/eventViewCompat/latestEvents/publicEventPageLineup contract) -- the SAME 17 fail on origin/main in this sandbox |
| edit-in-place + page suites | green (incl. 23 new + 3 new) |
| tsc -p tsconfig.app.json | tsc run on f6d72a2: 0 errors in branch files |
| check-knip | PASS |
| check:mojibake | PASS |
| PR body label checks (real-data, phone-qa) | both exit 0 |
| npm run lint chain, pre-ship, e2e, integrity, /code-review | NOT run (context budget) |
| Vercel preview URL | not known: no PR / Vercel token in this worker |

## Not verified
- Signed-in walk on the live database; real phone; iOS keyboard overlap.
- The lint chain, pre-ship, e2e gates and a /code-review round.
- PR not opened (no allowed GitHub tool); open it with the body below.

## PR body (validated with both label checks)
## Summary
Page-details brief, job 1 of 2 (card and Save). An organiser with missing public-page details sees "Complete your page" on their public page and on /account/o/page, and adds each detail with ONE tap on Save in a light sheet. The dashboard row (job 2) is not built.

Coverage: CHECKLIST.md "Done when": 6 of 10 covered here (3, 4, 5, 6, 8, 9 for the card; 10 for card + sheet). 1, 2, 7 and the row half of 10 are job 2. Rules 12-25: 13, 14, 15, 16 (live refusal copy in the sheet), 17, 18, 19, 20, 22, 23, 24, 25 covered; 12 and 21 are the row / release scope.

Files outside the list: `src/modules/organiser/edit-in-place/parts.tsx` -- the old CompleteCard became dead after the swap and knip (CI) fails on a new unused export, so it is removed. Tests changed (old card behaviour the brief replaces): EditInPlaceLayer.test (3 -> 5 details, no second unsaved tag on the card, "Your page is complete" after the last save), fixedLayers.test (the card is now solid white, contrast checked on white), visibility.matrix.test (rule 18: the blank-page box no longer carries an About pencil; the card asks).

## Verified on real data
- Shapes surveyed: prod stsdtacfauprzrdebmzg, read-only counts of 53 organisers with an owner/manager seat: 3 no photo, 43 no year, 23 no website, 2 no Instagram, 43 no About, 0 only-website-missing, 4 all filled, 11 with socials.whatsapp, 26 where socials.website differs from the website column, 2 About over 150, 2 inactive.
- Checks run: new pageDetails.test.tsx (23: one-tap patch per field, socials merge keeps whatsapp, two stale caches both survive, failed save keeps text, photo retry no re-upload, card hidden only-website / all filled, old draft loses to the typed value and the bar clears, last needed field keeps Website then "Your page is complete"); Page.test.tsx (+3: editor card, no jump to "Saved" incl. old-draft case, no card on a non-live page); edit-in-place + page suites green; tsc -p tsconfig.app.json 0 errors in touched files; check-knip PASS; check:mojibake PASS.
- NOT verified: a signed-in walk against the live database (the walk used the real layer with a fake server in prod shapes); /code-review round not run (context budget); every CI job step not run locally; PR not opened by this worker.
## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways spill (scrollWidth - innerWidth = 0) on card, sheet, after save and on the error state.
- Walked: card (most-missing shape) -> Add about -> light sheet with meter and 150 counter -> Save -> card 3 of 5, no bar; Add year started with server failure -> error box, typed 2019 kept.
- Not verified: real phone; keyboard overlap on iOS; the editor card inside the P3 shell in a browser (unit-tested only).

## Tap table
| button | destination | prototype/OLD |
|---|---|---|
| Card item Add / whole item | light sheet for that field | prototype |
| Sheet Save | one-field save, sheet closes on success | prototype |
| Sheet Cancel / backdrop | closes, About text kept | prototype |
| Editor card Add | same light sheet, stays on /account/o/page | prototype |
| Pencils | dark sheet, Done then bar Save | prototype (unchanged) |
