# Handover: page-details build, job 2 of 2 (review fixes, dashboard row, event name)

Ticket dt_4a5246910bca. Branch `claude/page-details-build`, PR #3559. Brief: `brief/page-details-2:docs/briefs/page-details-2.md` (Brief-version 2). Main merged in (a603c37).

## Done
- A1-A4 (EditInPlaceLayer.tsx, draftModel.ts): old draft held in storage and restored on a failed one-tap Save; 20 s timeout -> network message; card-sheet text in localStorage (`bc:organiser-edit-typed:v1:<id>`, never on the bar, cleared on success); 'nothing' says "Nothing was saved", never "Saved at".
- p3/r4/DetailsRow.tsx (new, prototype markup): reads `ownOrganiserEntityQueryKey` with `fetchOwnOrganiserEntity` (same shape useOwnPage keeps there); hidden while loading, on failure, door/viewer, not live, nothing / only Website missing, while the grace banner ("N things left") shows or Match's More shows "N answers left". Tap -> `/organisers/<slug|id>#complete-your-page`.
- Placed below the hero on R4HomeMatch and R4HomeV2; classic R4Home below the main button (and in EmptyHome).
- EventNameLink (in R4HomeMatch.tsx): the name in the Match kicker (live, tonight, after) or title (selling) and the V2 kicker opens P3_PATHS.event; 44 px, small arrow. Classic unchanged (has "Open this event").

## Left / next steps
- PR body below NOT written to #3559: this worker may not run gh. Paste it (both label checks exit 0 on it).
- Browser walk of the row and event link at 390x844 and 320; full lint chain, e2e smoke/p3, integrity, pre-ship; a /code-review round (screens with saves = risky class).
- Pre-existing, not fixed: the bar Save (saveDrafts) drops socials.whatsapp (job 1 note).

## Checks (local, per job)
| job / step | result |
|---|---|
| unit: edit-in-place + page + p3/r4 | 90 files, 3525 passed |
| unit: full src/modules/organiser/p3 | 426 files, 13262 passed (before the last small layer change; r4 rerun after) |
| unit: full repo | NOT run |
| tsc | tsc run on 7ac26fb: 0 errors in branch files (tsconfig.app.json; app/routes +types errors are generated-file noise, same on main) |
| knip-guard (check-knip) | PASS, 557 = baseline |
| check:mojibake | PASS |
| eslint touched files | equal to main (4 pre-existing in EditInPlaceLayer) |
| PR body label checks | real-data 0, phone-qa 0 |
| lint chain, e2e smoke, e2e p3, integrity (check:images AUDIT_STRICT), pre-ship | NOT run (context budget) |
| Vercel preview | not known: no token / no gh in this worker |

## Not verified
- Browser walk at 390x844 / 320 for the job 2 row and event link; real phone.
- CI jobs listed NOT run above; /code-review round.

## PR body
## Summary
Page-details brief, jobs 1 and 2 (PR #3559). Job 2: review fixes to the one-tap Save (A1-A4), the Home row "N details missing" below the hero on all three homes, and the event name on Home opening that event.

Coverage: CHECKLIST.md "Done when" 10 of 10 built (1, 2, 7 and the row half of 10 added in job 2); 9 (320 wide) is unit/structure only, not browser-walked in job 2. Rules 12-25: all 14 covered (12 row only when neither "N things left" nor "N answers left" shows; 21 release-1 scope).

Part A findings: A1 real (draft deleted before the call) -- fixed: the old draft is held in storage during the call and back on the bar on failure. A2 real (no timeout on RPC or links read) -- fixed: 20 s timeout returns the network message, typed text and old draft kept. A3 fixed: card-sheet text kept in localStorage (own key, never on the bar), cleared on a successful save. A4 real (`'nothing'` fell through to `savedMessage`) -- fixed: "That is already on your page. Nothing was saved."

Files outside the list: `edit-in-place/__tests__/visibility.matrix.test.tsx` -- a job-1 assertion raced the lazy layer (failed about 1 run in 3 on the unchanged branch); same assertion, now awaited. No assertion loosened. `EventNameLink` lives in R4HomeMatch.tsx (no new file).

Classic home: unchanged for Part C -- it already has the "Open this event" row.

## Verified on real data
- Shapes surveyed: prod stsdtacfauprzrdebmzg, read-only counts of organisers with an owner/manager seat: 51 live (4 all filled, 0 only-website-missing, 6 one missing, 41 two or more), 1 draft, 1 archived; 0 without a slug. Job 1 survey: 11 with socials.whatsapp, 2 About over 150.
- Checks run: vitest edit-in-place + page + p3/r4 (90 files, 3525 tests) green, full p3 suite (426 files) green; new oneTapFixes.test.tsx (8, all failed on the unfixed layer first), DetailsRow.test.tsx (25: 0/1/many, names, bar, every hidden case, save lowers count, tap to anchor slug and id), eventNameLink.test.tsx (10: Match kicker/title, V2 kicker, 44 px, arrow, right event); tsc 0 errors in branch files; check-knip PASS (557 = baseline); check:mojibake PASS; eslint on touched source = main's count (4 pre-existing in EditInPlaceLayer).
- NOT verified: browser walk at 390x844 / 320 in job 2; full `npm run lint` chain, e2e smoke and p3 gates, integrity job, pre-ship; /code-review round; signed-in walk on the live database; Vercel preview URL (no token in this worker).
## Phone QA
- Sizes checked: 390x844 and 320x844 in job 1 for card and sheet (no sideways spill); job 2 row and event link checked by markup only (row is full width with min-width 0 text, link wraps with overflow-wrap anywhere).
- Walked: job 1 card -> Add about -> Save; failed save keeps text. Job 2 not browser-walked.
- Not verified: the job 2 row and event-name link in a browser at 390x844 and 320; real phone; iOS keyboard overlap.

## Tap table
| button | destination | prototype/OLD |
|---|---|---|
| Home row "N details missing" | /organisers/<slug or id>#complete-your-page (card in view) | prototype |
| Event name + arrow (Match kicker or title, V2 kicker) | P3_PATHS.event(seriesId) | prototype |
| Card item Add / whole item | light sheet for that field | prototype |
| Sheet Save | one-field save; closes on success; error box, typed text and old draft kept on failure or 20 s timeout | prototype |
| Sheet Cancel / backdrop | closes, typed text kept (survives reload) | prototype |
| Classic home "Open this event" | P3_PATHS.event (unchanged) | prototype (unchanged) |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDNoHYiN4y3L1Fsaa8

---

# Job 1 handover (kept)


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
