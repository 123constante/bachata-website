# ev-b3 V3 fix2: review r2 findings on website#3160

Size: 5 files, 200 lines
Design: owner-approved frozen mockups; every frame's text and CSS is in `docs/briefs/ev-b3-v3-frames.md` on branch brief/ev-b3-v3.

Branch: claude/ev-b3-v3 (head 8b6fab1bd). Edit only files already changed in that PR. Without the `look` prop the DOM and words stay exactly as today (create flow and WhereSheet). No new server call. Typed input is never lost. CSS in px. HTML entities in JSX. Never run `gh api`.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per field, state and option on these venue screens, from the admin app's venue form, the current Website code, the public venue page and the frames, each with file:line; GAPs listed. End with a coverage count and paste it in the PR body.

## Fixes (files under `src/modules/organiser`)
1. MEDIUM, typed input lost, `shared/VenueAddSheet.tsx` line 29 and the save effect: with `initialPlace`, the saved draft is skipped and overwritten. When the stored draft's place is the same place as `initialPlace` (same `osm`, or same lat and lng), use the draft. Test: type name and phone, unmount, reopen with the same `initialPlace`, fields come back.
2. MEDIUM, dead end, `p3/v2/VenueFind.tsx` line 104: with the look on, a search that finds nothing must NOT open the add form with no map pin. Stay on the search input, keep the typed text, and show one red line: "Nothing found. Try the postcode or a Google Maps link." (Back goes to "Find it by" as today.) Name this line as a GAP (no frame) in the PR body. Flag off keeps today's behaviour.
3. MEDIUM, `shared/venueAddMatch.css`: sheet header as the frames: "Close" not underlined, min-height 40px, padding 0; header row min-height 40px. Scope with `.p3-sheet:has(.vam)` or the existing scope so no other sheet changes. See `FinishedPopup.tsx` line 19 for the same style.
4. LOW, postcode pick (empty street, often empty name): with the look on, show the hint "Type the venue name and street: postcodes don't include them." in the `vam-why` style when `initialPlace` has an empty street and a real pin. Name it as a GAP in the PR body.
5. LOW, `shared/venueAddMatch.css`: "Add the venue name to save." has margin 15px 0 (frame ev-v-venue-form-noname).
6. LOW, `shared/VenueAddSheet.tsx` about line 311: the form's "Start again" is `disabled={busy}`.
7. LOW, `p3/v2/VenueFind.tsx` `onRestart`: also clear the stored venue draft, so the thrown-away place does not come back in the create flow. Use the existing `clearDraft`.

## Tests
One test per fix 1, 2, 6, 7. They must fail on 8b6fab1bd.

## Done when
tsc has 0 errors in your files, knip adds no finding, organiser tests pass. Fill the PR body "Verified on real data" and "Phone QA" if `gh` works, else put the text in your report. Commit, push once, `[worker-done <ticket>]` in the last commit subject.
