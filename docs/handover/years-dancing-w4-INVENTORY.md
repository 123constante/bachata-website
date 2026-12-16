# years-dancing W4 INVENTORY (public printers of "years dancing")

Spec: docs/briefs/years-dancing/spec/ladder.md. Mockup rule for this slice: public row text only; Under 1 year / 1 year / N years.
All printers receive `dancerView.yearsDancing` = `String(currentYear - dance_started_year)` (dancerPublicProfile.ts:228-231), no filter.

| # | Printer | file:line (main) | Today (flag OFF) | W4 (flag ON) | In this PR |
|---|---|---|---|---|---|
| 1 | Public page model, `facts.dancing` | dancer-app/public-page/model.ts:363 | `N year(s)`, SHOWS "0" | yearsDancingText | MOVED OUT to W4b (dancer-app isolation CI) |
| 2 | `yearsDancingLine` (facts) | person-page/facts/index.ts:76-79 | `N years dancing`, hides 0 | yearsDancingText | yes |
| 3 | Dancer world card `years` | person-page/worlds/dancer/model.ts:63 | via #2 | via #2 | yes (via #2) |
| 4 | DancerProfileGrid role tile | components/profile/DancerProfileGrid.tsx:190-196 | flag-split text | yearsDancingText | yes |
| 5 | DancerProfileGrid Experience tile | DancerProfileGrid.tsx:100-104,325-345 | `calculateDuration` + months | stored value only, no months | yes |
| 6 | Hub `factsOf`, `cardLine` | person-page/hub/model.ts:104-113 | via #2 | via #2 | yes (via #2) |
| 7 | Template headline | person-page/template/model.ts:228 | via #2 | via #2 | (free) |
| 8 | DancerPageM1 "Dancing" row (`exp.years`, "since YYYY") | dancer-app/public-page/DancerPageM1.tsx:76-77,137-139 | `N years . since Y` | NOT migrated | W4b |
| 9 | DancerCards `experience.years` | person-page/restore/DancerCards.tsx:117,125 | raw | NOT migrated | W4b |
| 10 | Dancers list, peopleListRows | pages/Dancers.tsx:78, app/lib/peopleListRows.ts:21 | map value | NOT migrated | W4b |
| 11 | dancerPublicProfile carry start year | modules/profile/dancerPublicProfile.ts:228 | derived string | NOT changed | W4b |

Readers that only test "is it set": me/model.ts, homeOptionB profileProgress, goLiveKeys.ts:137 (untouched).
Admin readers of dance_started_year: admin repo not in scope here; untouched.
SEO / OG / share cards: grep of src, app, api, public, scripts found NO years-dancing text in meta/OG/share code. Nothing to change.

## GAPs against the mockup
- G1 The printers get the derived string, not the stored start year. W4 maps it back (`yearsDancingTextFromYears`: start = now - n) so junk/blank/negative/pre-1950 give no line. Exact within one render. Real fix = W4b item 11.
- G2 Facts chip loses the word "dancing" ("4 years" not "4 years dancing"), per "one wording"; hub card and headline read bare "4 years". Owner to confirm on the preview.
- G3 DancerPageM1 (#8) still prints its own text; the "Years dancing" row label is not applied (W4b).
- G4 The guard still lists 3 migrated files: their flag-OFF branch keeps the old text; delete entries with the OFF branches when the flag is removed.

G5 Printer #1 reverted to origin/main in this PR (dancer-area-isolation); stays in guard DEBT; its matrix rows removed from the test.

Coverage: 11 printers/readers listed; 6 migrated (2-7), 5 left to W4b (1, 8-11). 4 GAPs-by-design recorded plus 1 guard note.
