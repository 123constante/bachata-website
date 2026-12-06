# Brief: been-here w3b nit fixes (Website, switch stays off)

Repo: bachata-website. Branch: claude/been-here-w3b-nits (from origin/main). Design: unchanged, no visual change; the winner prototype https://claude.ai/artifact/7ky5yc253mLcUDkqPPDawG stays the reference.
Size: 3 files, 40 lines (src/pages/RaffleWin.tsx, src/modules/raffle-win/screens/HonestySheet.tsx or wherever BEEN_RETRY lives, the RaffleWin.beenTo test).

Read the review first: git fetch origin claude/review-2886-r1 then git show FETCH_HEAD:docs/review/2886-r1.md (Verdict PASS WITH NITS, now merged).
Do:
1. Nit 4: BEEN_RETRY ("Couldn't save, try again") must not contain a raw curly apostrophe literal. Use the existing repo convention for apostrophes in TSX (an entity or an escape like ’) so it survives cp1252. Run `npm run check:mojibake` if it exists. Rendered text must stay exactly "Couldn’t save, try again".
2. Nit 1: for RPC reasons `no_organisers` drop that night from her list and go back to pick (or none if empty), same path as night_not_open; `no_phone` and unknown reasons keep the retry line. Test for no_organisers.
3. Nit 2: add one test: sign-in return (raffle_win_from_auth) with the switch on reopens the question sheet with her night kept.
Switch behaviour otherwise unchanged; switch off = today. Run npx tsc --noEmit and npx vitest run src/pages src/modules/raffle-win; report counts. Push once. End final commit subject with the worker-done ticket marker. Stop after the push and report.
