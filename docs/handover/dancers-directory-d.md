# Handover: dancers directory, job D (2026-12-30)

Branch `claude/dancers-directory-draw`, PR #3926. Ticket dt_13d41d2fa391. Brief: `docs/briefs/dancers-directory-d.md` on `brief/dancers-directory-page`.

## Done
All 11 build items in the brief. Code and tests are pushed.

## Left
1. **Paste the PR body below into PR #3926** and update its title. The worker could not: `gh pr` is refused in cloud sessions and the ticket bans `gh api`. Until then the "Verified on real data" and "Phone QA" checks may be red.
2. Read CI on the PR, above all the perf budget, SEO, e2e smoke and phone jobs: they gave no usable result in the sandbox.
3. One `/code-review` round (Tonight routing and the edit-profile toast are the risky parts).
4. Owner phone check on the preview, then merge.

tsc run on the final commit's tree: 0 errors in branch files. The root config may not cover test files: it did not flag a removed import in a test.

## PR body
(both body checks exit 0 on this text)

---

The drawn Dancers page, live: `/dancers` now shows the people in your city sorted into rows by role, style, language and plans. Brief: `docs/briefs/dancers-directory-d.md` (version 2). Design: https://claude.ai/artifact/J2g39gzVBMwzgRC7MDLTKx

## What changed
- **/dancers** is the drawn screen (`DancersScreen.tsx` and `dancers.css` moved from `prototype/`, git shows a rename), fed by one read, `get_dancers_directory_v1`. A failed or malformed reply shows "Try again", never an empty page or unlisted people.
- **Languages and styles** are cleaned to one list (`knownLists.ts`), so "en" and "English", or "Bachata Sensual" and "Bachata sensual", share a row.
- **Sign-up** from the page uses the real sign-up and comes back: partner to `/tonight?see=who`, plans to /dancers with the Plans tab on.
- **Tonight**: `?see=who` opens See who once and leaves the address. No photo yet: "Add your photo to see who".
- **Edit profile**: "Dancers looking for a partner can see you." shows only when the server's own list includes you. Otherwise it says what is missing.
- **Server page**: every listed dancer is a real link; URL, title, canonical and the one H1 are unchanged; new meta description.
- The `communityPage` flag, the old Community page, `DancersLegacy`, the dancers wall adapter and `prototype/dancers-directory` are gone.

## INVENTORY: 26 of 26 cases
| Drawn case | Where the app renders it |
|---|---|
| visitor, unfinished, listed, teacher | `/dancers`; the line or card is `ListedSlot` |
| style, language, plans, plans-out, plans-few, name, see-all, two, no-match | `/dancers`, `DancersScreen` tabs, search and rows |
| gate-tonight, gate-fest, gate-partner, city-sheet | `/dancers`, sheets |
| loading, failed, empty, one | `/dancers`, `DancersPage` state |
| page-today, page-after | `/dancers/:id`, already on main (#3931); not touched here |
| row-can, row-photo | `EditScreen`, Dance partner row |
| who-photo | `SeeWhoPanel` on Tonight |

## Choices to check
- **WhatsApp button**: the brief asks for the phone share sheet, the drawing has WhatsApp and Copy link. Both buttons look as drawn; on a phone the WhatsApp one opens the share sheet, elsewhere it opens WhatsApp.
- **Invite link** goes to the real sign-up page, because `/join` does not exist.
- **Style names** follow the teachers' list, so "Bachata Tradicional" and "Dominican bachata" share one row called "Dominican bachata". The drawing's names were made up.
- **City picker** lists only switched-on cities with a dancer in them.
- **Two reads, not one**: the directory reply has no city slug, so the switched-on cities are read first.

## Files outside the brief
`ListedSlot.tsx` (took its list from the deleted Community page), `buildSeoForRoute.ts` (description), `partnerSeen.ts`, `meetApi.ts`, `featureFlags.ts`, `flag-expiry.json`, the dancer-area allowlist, wall `lists.tsx` and `model.ts`, `dancerListModel.ts` (no importer left), and tests. Over the brief's 14 files, mostly tests.

## Tests changed or removed
- Tests of the deleted Community page, legacy list and wall adapter went with that code. The new behaviour is covered in `dancersPage.test.tsx`.
- Hidden test dancers: the list rule now lives in the RPC, so those client-filter tests went; sitemap and noindex tests stay.
- `notListedCard.test.tsx`: someone already on the page now sees the drawn "You are on this page" line, where the old page showed nothing.
- `failedLoadIsNotEmpty.test.tsx`: the "no signal" case for Dancers was skipped and now runs.
- Flag sticker phone spec: the `/dancers` row went, because the drawn page has no flags.

## Preview
Vercel builds a preview for every push; its link is in the Vercel comment on this PR.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-30. 137 listed dancers: London 133, Birmingham 2, Berlin 1 and Manchester 1 (both switched off). Leader 46, Follower 82, Lead and Follow 9. No missing names or photos, 18 joined in the last 48 hours. Two-spelling cases found: "en" and "es" beside English and Spanish, "Bachata sensual" 13 beside "Bachata Sensual" 84, "Moderna" 10 beside "Bachata Moderna" 67. Plans today: nobody out tonight, no festival.
- Checks run: full unit suite, 48,465 passed and 36 failed. 19 of the 36 came from this branch, are fixed, and pass when re-run. The other 17 are 12 live-database contract tests and 5 in `integrityCouldNotRun.test.ts`; not re-run on main. Typecheck, knip, mojibake, dancer-area isolation, flag expiry, legacy tables, legacy program RPCs, chunk cycles and the production build pass.
- NOT verified: the page against the live database (production shapes with made-up people were used); signed-in reads with a real account; `lint:architecture`, `check:rpc-typing` and `check:images` fail on files this PR does not touch; `check:bundle-budget`, `check:first-load-requests`, `check:lazy-route-css` and `check:seo` gave no usable result here, so CI has to answer; `check:wallclock-brand` timed out; e2e smoke and the phone suite were not run to the end; no separate `/code-review` round.

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: 19 cases of the real page and the Tonight photo sheet in a browser, with the drawing's made-up people. 16, the sheet included, were compared side by side with the drawing at c47c44c. The loading picture caught the app's own route placeholder, not the drawn skeleton. Nothing spills sideways at either size.
- Not verified: a real phone, the phone share sheet, the edit-profile line on screen (unit tests only), and the unfinished-profile and teacher views on screen (unit tests only).
