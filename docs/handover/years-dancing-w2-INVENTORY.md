# INVENTORY: years-dancing W2 (ladder list + Me tab Edit screen)

Screens/readers this slice touches (src/modules/dancer-app/screens/edit/EditScreen.tsx at base ebfe3ed):

| # | Item | Where | GAP vs spec |
|---|---|---|---|
| 1 | Field "Dancing since", id `dance_started_year`, label | EditScreen.tsx ~459 | Spec label is "How long have you been dancing?" + hint; ladder renders its own |
| 2 | 4 ChipChoice bands (YEAR_BANDS: Just started, 1-3, 4-6?, 6+) | nextStep.ts:113 | Ladder has 77 rows; bands untouched when flag off |
| 3 | Re-tap selected band clears (set null) | EditScreen.tsx ~465 | S10: no clear in ladder |
| 4 | Same band keeps stored year (no change sent) | EditScreen.tsx ~467 | Ladder: untouched draft = no delta (S4) |
| 5 | bandForYear / savedBand | EditScreen.tsx:353-354 | Unused when flag on |
| 6 | Field error `shown('dance_started_year')` (server `invalid_year` -> field) | errors.ts:120, EditScreen | Ladder shows error under list, keeps pick |
| 7 | FOCUS_IDS.year -> `dance_started_year` | EditScreen.tsx:205 | Focus effect now also finds `[role=radio][tabindex=0]` |
| 8 | Draft type `dance_started_year: number|null` | api/types.ts | none |
| 9 | Server range check 1950..now | fakeBackend.ts:106 (admin RPC authority) | none |
| 10 | Public page printers, partner years, admin readers | model.ts, facts, etc. | Out of W2 scope (W3+); admin repo not inventoried |

States built: null, 0, 1, 12, 76, old 4/8, junk (<1950, future), error, disabled while saving, selected tick, "nothing yet".

Coverage: 10 items listed; 7 handled in W2, 3 out of scope (named above).

## W2b review fixes (head 0d9e8b9 review)

| # | Item | Where | GAP vs spec / fix |
|---|---|---|---|
| 11 | `?focus=year` focus query (first button = row 0) | EditScreen.tsx ~345 | Fixed: `[role=radio][tabindex="0"]` first, old selector as fallback |
| 12 | Scroll on open | YearsLadder.tsx ~28 | Fixed: only with `scrollToSelected` (Edit passes it for `?focus=year`); default none |
| 13 | Duplicate id `dance_started_year` | EditScreen.tsx ~462 + ladder default id | Fixed: wrapper id dropped; label is the ladder's `aria-labelledby`; FOCUS_IDS lookup hits the ladder div |
| 14 | `now` source | EditScreen.tsx (no server year on screen) | GAP: no server year is available to the Edit screen, so the browser year is kept (yearsDancing.ts clampNow) |
| 15 | Tests: Back keeps unsaved pick; January rollover; focus; scroll on/off; single id | __tests__/ | Added |

Coverage: 5 items listed; 4 fixed, 1 GAP (server year) named.
