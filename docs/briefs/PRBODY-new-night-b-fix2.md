## Verified on real data
- Shapes surveyed: none (no data reads; the sheets edit a local draft). Draft shapes covered by tests: one date, weekly, monthly, other dates, each with and without a server row.
- Checks run: vitest newNightSheetsB + newNightPage (32 pass; 3 new tests fail on old code); check:mojibake; tsc -p tsconfig.app.json: 0 errors in p3/new.
- NOT verified: the server accepting `format: recurring` on an existing one-date draft (admin repo owns it); full CI jobs; lint chain.
## Phone QA
- Sizes checked: none.
- Walked: nothing in a browser; values were set from the spec JSON.
- Not verified: 390x844 walk of the page shell and the three sheets, preview URL.

Choice for the One-date switch: no collapse command exists on this site, so the "One event" chip is disabled with a visible reason once the server row exists and the draft repeats.
