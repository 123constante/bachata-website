# Handover: hunt wave 3 lists

All five bugs are fixed and pushed on `claude/hunt-w3-lists`. **No PR is open**: `gh pr create` is refused in cloud sessions (GraphQL) and the task forbids `gh api`.

Next step: open the PR against `main` with the title "Hunt wave 3: directory and search buttons, filters and empty states (B19 B20 B22 B96 B105)" and the body below. CI has not run.

tsc run on b3b45b8: 0 errors in branch files. `scripts/prepush-check.mjs` does not exist here; PR body labels checked with both PR body scripts (exit 0).

---

Hunt wave 3: directory and search buttons, filters and empty states. Brief: `docs/briefs/hunt-w3-lists.md` on `brief/hunt-w3-lists`. No database change.

## Per bug
- **B19 fixed.** View Portfolio links to the website, else the Instagram profile; hidden when neither is valid. The category tabs are removed (stored `videography_styles` values do not match the four tabs).
- **B20 fixed.** Area grouping and area chips are London only; other cities get one list headed with the city name, and the intro no longer says "by area". The `'London'` address fallback is the city name. London HTML is unchanged (golden test).
- **B22 fixed.** `FILTER_PARAMS` drives Clear all and the filter badge; Level is in it.
- **B96 fixed.** Vendors keeps search, city, category and page in the URL; VendorDetail keeps the tab there.
- **B105 fixed.** Separate filtered and unfiltered empty states; pager only with more than one page; the failed read has Try again.

## Left, and why
- B105: no shared empty-state component. None fits without a new file or a vendor value in the listing-request enum (admin repo), so the unfiltered state links to Tonight. Other directory pages were not changed (outside the brief's files).
- VendorDetail's failed-load screen still has no retry (not one of the five bugs).
- Size: with tests the diff is over the brief's 400 lines (much of it re-indentation).

## INVENTORY.md
Screens touched (5 of 5 listed): `/videographers`, `/venues` and `/city/:slug/venues`, `/search`, `/vendors`, `/vendors/:id`. Saves touched: none (0 of 0).

## Checks
`src/pages/__tests__/huntW3Lists.test.tsx`: 14 of its 15 cases failed on the unfixed code; all pass now.

`npm run test:unit`: 44215 passed, 17 failed in 5 files none of which this PR touches (4 live-database contract files, blocked by the sandbox network, and `tests/integrityCouldNotRun.test.ts`).

`npm run lint`: 8 links fail, each also fails on `origin/main` (a338b49).

## Verified on real data
- Shapes surveyed: production, read-only, counts only: videographers 2 (0 active; 1 website, 1 Instagram URL; styles not matching the tabs), public vendors 0, venues London 63 plus Birmingham 2, Nottingham, Budapest, Istanbul, Gammarth 1 each, none without station and address.
- Checks run: new tests, London venues golden, `tsc --noEmit -p .`, knip, dancer-area isolation, mojibake.
- NOT verified: live database rows in the browser (the walk used mocked responses), the Vercel preview.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways overflow.
- Walked: Videographers, Birmingham venues, Vendors empty, filtered and one row, Browse products, category link and Back, typing mid-word, Search Clear all. Dev server, mocked data.
- Not verified: a real phone, the Vercel preview, London venues in the browser (covered by the golden test).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAK6TkSJBgUoKaVQTr
