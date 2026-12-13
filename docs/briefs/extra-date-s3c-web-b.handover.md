# Handover: extra date S3c web-b

Done: price sheet (door + online), session time edit, N1, N2, tests. Left: browser walk at 390x844, owner_add_date_v1 live check, PR could not be opened (gh refused). tsc run on HEAD: 0 errors in branch files.
Time note: set_time carries only the date's first start and last end; a middle-session edit that leaves both unchanged sends nothing.

PR body to paste:

## Verified on real data
- Shapes surveyed: none read from prod this run (no data read needed: the form reads the workspace it is given). Shapes covered in tests: usual door price set / none / not owner-shaped (read only); 0, 1, 2 paid online tickets; no money (Stripe not connected); sessions untouched / moved / moved back; all 8 server refusal words; replay.
- Checks run: vitest addDate* + oneOff (98 pass); tsc -p tsconfig.app.json 0 errors in organiser files; check:mojibake clean; eslint 0 errors on touched files; N1 and N2 tests fail on the unfixed code.
- NOT verified: owner_add_date_v1 against the live server; the Vercel preview; full lint chain and pre-ship.
## Phone QA
- Sizes checked: 390x844 NOT walked in a browser this run.
- Walked: nothing in a browser; sheet reuses the existing V2Sheet look.
- Not verified: the layout of the Price sheet and the session buttons on a phone. Design specs 03-price-change and 04-price-sheet are not on any pushed branch, so the sheet copies the existing night price sheet, not the spec.
