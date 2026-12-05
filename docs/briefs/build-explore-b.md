Branch: claude/build-explore-b
Size: 3 files + tests, ~150 lines
Brief-version: 1
Model: sonnet

# Explore slice B: tapping the search box shows a Recent list (Instagram style). Flag `searchExplore` (existing, now ON) gates it: phones only, flag-off unchanged.

Owner request 2026-12-05 (phone screenshot): on a phone, tapping the search box opens the keyboard and squeezes the Explore page into a thin strip above the keyboard. Instagram instead swaps the page for a "Recent" list. Do the same. Locked design = `docs/design/search-prototype-v6.html.md` (on origin/brief/build-explore-a; `git show origin/brief/build-explore-a:docs/design/search-prototype-v6.html.md`), JS render() branch `if(!k&&focused)`.

## Behaviour (all of it, nothing more)
1. Search box focused AND empty text AND Explore on (phone): hide the Explore page and its sticky footer ("Reset / Show N events"); show the Recent list. KEEP ExplorePanel mounted (hidden, e.g. `hidden` attribute or display none) so the user's filter picks survive.
2. Recent list: header row "Recent" (left) + "Clear all" (right, only when there is at least one recent). Rows from `readRecents()` in `src/lib/searchRecents.ts` (max 5, keep). Row = clock icon in a round chip + term text + an X button.
3. Tap a row: put that term in the box, run the search, blur the keyboard (same as Enter). Tap X: remove that one term, list stays, box stays focused (do NOT blur: pointerdown preventDefault on the list so the keyboard does not close). Tap "Clear all": `clearRecents()`, list becomes the empty state.
4. Empty state (no recents): bold line "Your searches show up here", small line "Type a name, venue or night to start." No dead end.
5. Start typing: normal results (existing behaviour). Clear the text with the X in the box while focused: back to the Recent list. Blur with empty text (tap outside / keyboard down): Explore page returns, picks intact.
6. Phone Back while focused or with text: clear text, blur, show Explore (existing exploreBack logic; do not break the history handling).
7. Enter on a term of 2+ chars already calls pushRecent; keep it. Add `removeRecent(term)` to `src/lib/searchRecents.ts` (case-insensitive, same try/catch style).

## Exact CSS (copy these values; px sizes, NOT rem: the site html font-size is ~13.5px on phones)
- header row `.rhead`: display flex, space-between, align-items center, padding 12px 14px 2px, font-size 16px, weight 700. "Clear all" button: font-size 13px, colour gold #ffa800 (same gold the Show-events button uses), weight 600, height 44px, padding 0 4px.
- row `.rec`: flex, align center, gap 12px, padding 0 4px 0 14px, height 52px, width 100%, text-align left. `:active` opacity .75.
- icon chip: 34x34px, border-radius 50%, background = the search-box field colour (#2a323e), centred icon 17x17px, colour muted (same muted grey as other secondary text on this overlay).
- term text: flex 1, font-size 15px, colour default text.
- X button: 44x44px tap area, centred 16x16 icon, muted colour, aria-label "Remove <term>".
- empty state: padding 28px 20px, centred, muted colour; bold line colour default, 16px, margin-bottom 4px.
Use the overlay's existing dark palette; do not add new colours. Punctuation in JSX via entities (&mdash; &hellip; &rsquo;), never raw unicode.

## Situations (each needs a test)
focused+empty+recents / focused+empty+no recents / focused+text (results as today) / X removes one / Clear all / tap row runs search and blurs / blur empty returns Explore with picks kept / flag OFF or desktop: unchanged (no Recent list) / localStorage throws: empty state, no crash.

## Do not
Touch Explore filters, results grid, SQL, migrations, other flags. No new flag. Do not change `DiscoveryPanel` (flag-off path). Files over 2 KB: scripts/safe-edit.py / safe-write.py. Run `npm run test:unit` (search tests), `npm run lint`, tsc: green before push. One PR, flag stays as is.

## Inventory and coverage
Screens touched: 1 (search overlay, focused-empty state). Situations above: 9. End your report with: "situations tested N of 9" and list any not done.
