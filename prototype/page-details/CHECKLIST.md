# FEATURE: organiser "details missing" prompt
Owner: "can we set up a way so that every person that has fields missing, they are prompted for it and they can easily edit it straight away at a click of a button?"
Picks (clicks 2026-12-22): card also asks Website (optional) + About; dashboard row opens the card; event name tappable; look 1 "Clean"; scope = dashboard + card/edit sheets (public page stays dark/gold); one tap Save in the sheet; only-website-missing = row and card hidden.
Scope reading: "every person" = organisers (owner/manager). Dancer profiles are a separate job.

## Journeys
1. Owner/manager: dashboard -> row "N details missing" -> organiser page, card in view -> Add -> sheet -> Save -> card updates -> Back -> row count updated.
2. Owner/manager: opens own public page directly (link, search, share) -> sees card -> same.
3. Abandon: closes sheet (Cancel, backdrop, Back) -> nothing saved.
4. Error: offline / server refuses / signed out -> sheet stays open, typed text kept, message, retry.
5. New invite claim: claim -> payments -> dashboard -> row visible below the hero.
6. All filled: card and row not drawn.
7. Visitor / dancer / contributor / door: see nothing new, download nothing new.
8. Admin with a seat on many organisers: row follows the organiser the dashboard is showing.
9. Owner/manager: You -> Organiser page (own editor, works for drafts): same missing list and one-tap Save.
10. Field link: a link names one field and opens its sheet (later used by invites).
11. Two managers or two phones: a stale page must not overwrite a newer value in another field.

## Data sources (definitions read 2026-12-22)
| Source | Real filters | Screen assumes / gap |
|---|---|---|
| RPC organiser_home_v1 | caller's entity_members owner/manager only; all lifecycles | has NO year/website/about/instagram: row needs a second read |
| fetchOwnOrganiserEntity (organiser_profiles) | RLS only (no is_active filter) | use for the row's missing list; own cache key |
| fetchOrganiserEntity (public page) | not is_active=false, not archived/rejected | a draft page is not found publicly: no row for it |
| organiser_ownership_v1 | entity_members | canEdit = owner or manager |
| RPC organiser_profile_update_p5_v1 | owner/manager/admin; year 1900..this year; URL check; About server max 4000, app max 150; replaces whole socials | always save via saveDrafts (never a hand-built patch) |

Prod shape (54 organisers with a seat): 44 no year, 44 no About, 23 no website, 4 nothing shown, 0 only-website-missing, 1 not live. 29 users, 4 with several (max 49).
Missing list = PROMPTED_FIELDS saved empty: photo, year, website, Instagram, About.

## Grid (every cell mocked or n/a; mockup Version 2, new design)
Columns struck for all rows: "many (over 100)" (max 5 fields), "past" and "cancelled" (page details, not events).
"std" = not drawn: live message or live loader in the same sheet/card (standard state, owner click 2026-12-17).
| Screen | most missing | one missing | all filled | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|
| Dashboard row | mocked | mocked | mocked (hidden) | n/a: not drawn until read | n/a: read fails = no row | n/a: not drawn for door/viewer | n/a: appears when ready |
| Complete card | mocked | n/a: std, same card, one item | mocked | n/a: std | n/a: std | n/a: not loaded for visitors | n/a: std |
| Text sheet | mocked (Website) | n/a: std, same sheet | n/a: no Add to tap | n/a: std ("Saving...", button off) | mocked (server unreachable) | n/a: std ("Only the owner or a manager...") | n/a: std ("Saving...") |
| Year, Instagram, About, photo sheets | n/a: in mockup, not screenshot-checked | n/a: same | n/a: no Add | n/a: std | n/a: std | n/a: std | n/a: std |
| "Your page is complete" | n/a: needs all saved | n/a: needs all saved | mocked (self-test, after last save) | n/a: no load | n/a: no read | n/a: owner only | n/a: no load |

## Silent decisions (my default)
1. Row sits below the hero, outside "More" (hidden for new organisers there).
2. Row text: "N details missing" + names; 1 = "1 detail missing". N counts website when something else is missing too.
3. Row opens /organisers/<page> scrolled to the card; browser Back returns.
4. Saved field leaves the card. All saved: "Your page is complete" shows until you leave, then nothing.
5. All missing rows shown (no "Show more").
6. One-tap Save sends only that field; other unsaved edits stay on the bar. Sheets from the pencils keep Done then Save.
7. Sheet closes only on success. Error copy = live SAVE_COPY. Save off while empty, invalid or in flight.
8. Instagram format, website check, year range, About 150 counter: live rules unchanged.
9. No switch, no database change, no new stored data. Undo = revert the PR.
10. Page not public (draft/pending) or read fails: no row.
11. Every live control on the dashboard and page stays.

## New design (mockup Version 2)
- D1. One progress bar, a segment per detail (5), on row, card and sheet; card says "N of 5 done". A segment fills after Save (no motion if the phone asks for less).
- D2. Card is white on the dark page: icon, label, small importance word, reason; first item has the filled orange Add; whole item tappable.
- D3. Sheet: white, big box, full-width orange Save, Cancel below. Save off while an empty field stays empty; a failed save keeps the text.
- D4. Sheets opened from the card or a field link are light; sheets opened by the public-page pencils stay dark in release 1.
- D5. Saving the last needed field while only Website is left: the card stays with Website until you leave; next visit, no card.

## Rules (added after critic; owner picked Pro)
12. One prompt at a time on the dashboard: required "things left" / "answers left" first; the new row only when neither shows.
13. One shared "missing details" list feeds the card and the row.
14. A save from either page refreshes both page caches, so no count goes stale.
15. Old unsaved draft of the same field: the value typed now wins and the Save bar clears for that field.
16. Refusal caused by another field (name taken): sheet says which, keeps typed text.
17. Photo uploaded but save fails: retry does not upload again.
18. One prompt for About: the public page's "Just getting started" box and the card never both ask.
19. Card arrives late: scroll waits for it.
20. Closing a sheet with typed About text: text is still there on reopening.
21. Release 1 = list, row, link, one-tap Save, card and sheet look. Release 2 = the new dashboard look.

## Added after critic 2 (owner picked Pro)
22. One-tap Save sends only the typed field (absent keys are left alone by the RPC). Website/Instagram: read the current links first, because socials is replaced whole. Never re-send the cached page. Update the "never a partial patch" comment in draftModel.
23. One live sheet with a light option (dark by default). The mockup's copy never ships.
24. Own "Organiser page" editor gets the same card; one-tap Save holds no draft, so it never jumps to the "Saved" screen.
25. Test before release: two phones save different fields, both survive.

## Done when
1. An organiser with missing details sees the row on the dashboard with no events, one event, or many.
2. Tapping the row lands on the card without scrolling by hand.
3. Add, type, Save: live in one tap; the card and row count drop by one, no reload.
4. Typed input is never lost on any error.
5. Only website missing on arrival: no row, no card. All filled: neither.
6. Visitors and door staff see no change; the public page stays dark and gold.
7. The event name on the dashboard opens that event.
8. Saving one field never blanks another (Facebook, Instagram, website).
9. Nothing spills sideways at 320 wide.
10. The bar on row, card and sheet shows the same count.

## Self-check
Invite claim (5), draft page (10), several organisers (8), leftover unsaved edit (6).
Gap found: the card vanishes with no word after the last needed save when Website is empty (D5 fixes; mockup still does this).
Not verified: year, Instagram, About, photo sheets in the new look; what an owner with no Stripe sees above the row.
