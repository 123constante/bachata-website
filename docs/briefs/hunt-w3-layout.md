Branch: claude/hunt-w3-layout
Size: 12 files, 300 lines
Brief-version: 2
Design: none (bug fixes; screens keep their current look)

# WEBSITE: hunt wave 3 phone layout, breadcrumbs and language names (B102, B103, B104, B106, B107)

Fix every bug below at its cause. Each bug needs a test that fails before the fix and passes after it. One commit per bug.

Rules: reuse before new code. No layout or look change beyond what a bug names; if a fix needs a new screen, step or visible element that is not described, do not build it and say so in the PR body. No database change: where a fix says "admin repo", do the website half only and name the rest in the PR body. Typed input is never lost. HTML entities in JSX. Calendar files are off limits. You may add test files. If the file cap is not enough, fix the bug inside the listed files and name the rest in the PR body.

Inventory first: before editing, list every screen and save you will touch (INVENTORY.md section in the PR body) with a coverage count.

## What main lacks
- changed: B102 is fixed -- grep: hunt_w3_b102_fixed
- changed: B103 is fixed -- grep: hunt_w3_b103_fixed
- changed: B104 is fixed -- grep: hunt_w3_b104_fixed
- changed: B106 is fixed -- grep: hunt_w3_b106_fixed
- changed: B107 is fixed -- grep: hunt_w3_b107_fixed

## Files
- `src/pages/FestivalHub.tsx`
- `src/pages/FestivalGridCard.tsx`
- `src/modules/going/goingCopy.ts`
- `src/modules/person-page/hub/model.ts`
- `src/modules/person-page/restore/DancerCards.tsx`
- `src/modules/people-directory/PeopleChips.tsx`
- `src/pages/ForOrganisers.tsx`
- `src/lib/breadcrumbs/siteIa.ts`
- `src/components/venue/VenueDirectionsSheet.tsx`
- `src/pages/VenueEntity.tsx`

- tests beside the files above (new)

## Bugs
### B102 Festival cards squeeze the 'I'm going' text into 65px columns
- Where: `https://www.bachatacalendar.co.uk/festivals:174` (live-walk) - CONFIRMED
- What the person sees: On phones the cards are a tall, hard-to-read stack of one or two words per line, with names broken mid-word.
- How it happens: /festivals at 320 and 390: the three-column grid holds 'It's free: add your email, finish your dancer profile, and your first name shows here.' plus 'No one going yet' in each column; 'AB Internationa l Congress' breaks mid-word.
- Proof: FestivalHub.tsx:171-200 renders grid-cols-3 with gap 18px and p-5 when festivalCardGrid (on in prod), and puts FestivalGoing with its GoingButton in every card; goingState.ts:311 gives the signed-out view the full goingCopy.ts:52 sentence; names use break-words at 11px (FestivalGridCard.tsx:60). Width by calculation is roughly 95px at 390 and 75px at 320, so the '65px' figure is not verified, but a long sentence repeated in each narrow column follows from the code.
- Long-term fix: Root cause: the full-width going block is reused inside a one-third-width card. Give the going block a compact variant (button and count only), with the sign-in explanation once above the grid or in the sign-in sheet; if the owner prefers the text, use two columns. A layout change needs the owner's mockup approval. Guard: a 320px screen check of /festivals signed out asserting card text is not wrapped below a minimum width.

### B103 Person page shows language codes ('es, en') instead of names
- Where: `https://www.bachatacalendar.co.uk/people/julian-mr-m:183` (live-walk) - CONFIRMED
- What the person sees: The profile reads like raw data; the teacher page shows full names for the same kind of fact.
- How it happens: /people/julian-mr-m and /people/ramiro-zapata show '• es, en' under the photo.
- Proof: curl of https://www.bachatacalendar.co.uk/people/julian-mr-m returns a list item reading 'es, en'. person-page/hub/model.ts factsOf does languages.join(', ') on the raw codes (line 183 caller), while facts/index.ts languageLine already turns codes into full names and template/model.ts uses it.
- Long-term fix: In factsOf use languageLine(languages) from person-page/facts instead of join; that is the single hub caller. Check restore/DancerCards.tsx:146 (page.languages.join) is fed named values. Guard: hub model test with ['es','en'] expecting 'Spanish, English', or a branded type so raw language codes cannot be rendered directly.

### B104 Selected directory chip is off screen on Venues and Vendors
- Where: `https://www.bachatacalendar.co.uk/vendors:51` (live-walk) - CONFIRMED
- What the person sees: The visitor cannot see which section they are in; only a sliver of the selected chip shows at the right edge.
- How it happens: /vendors or /venues at 320: the chip row starts at Dancers and the selected chip is clipped or hidden. /videographers uses the same row (not walked).
- Proof: PeopleChips.tsx is a plain overflow-x-auto row with a hidden scrollbar and no code that scrolls the selected (aria-current) chip into view. organisersDirectory is on, giving 7 chips; by width arithmetic the Venues and Vendors chips start past or at the edge of 320px. The layout itself comes from the live-walk finding; I used no browser.
- Long-term fix: Root cause: the shared chip row never positions itself on the selected item. In PeopleChips, scroll the row horizontally (set scrollLeft on the row, not scrollIntoView, so the page does not move) to the aria-current chip on mount and path change; this covers all directory pages at once. Check other chip rows with a selected state (for example the venues area and day chips). Guard: a unit test for the scroll call and a 320px browser check on every directory route asserting the selected chip is inside the viewport.

### B106 For organisers breadcrumb reads 'Home > Home > For organisers'
- Where: `https://www.bachatacalendar.co.uk/for-organisers:22` (live-walk) - CONFIRMED
- What the person sees: Visible duplicate, also duplicated in the breadcrumb structured data input.
- How it happens: Open /for-organisers at 320 or 390.
- Proof: pages/ForOrganisers.tsx:22 passes [{label:'Home'},{label:'For organisers'}] while components/PageBreadcrumb.tsx always draws Home itself. curl of the live /for-organisers breadcrumb nav reads 'Home, Home, For organisers', so the JSON-LD built from the same items is affected too.
- Long-term fix: Root cause: a hand-rolled breadcrumb array against the project's breadcrumbs rule. Add a 'for-organisers' entry to lib/breadcrumbs/siteIa.ts and use buildBreadcrumbs on the page. It is the only hand-written 'Home' crumb array found by grep in src. Guard: a source test that fails when GlobalLayout receives breadcrumbs not produced by buildBreadcrumbs (or a literal label 'Home').

### B107 Long address spills out of the 'Copy address' row in the directions sheet
- Where: `https://www.bachatacalendar.co.uk/venue-entity/dance-station:220` (live-walk) - CONFIRMED
- What the person sees: On a 320px phone the address runs past the row edge.
- How it happens: Dance Station directions sheet at 320: 'Patch East, 80 Leadenhall Street, EC3A 3DH,' overflows. Seen in the full-page screenshot, where the closed sheet is rendered; the sheet was not opened by tapping.
- Proof: VenueDirectionsSheet.tsx:219 wraps the address in <span className='flex-1'> without min-w-0, and the child at about 227-230 uses 'block truncate'. A flex child's default min-width is auto, so a long address widens the row instead of truncating. The sheet is used by VenueEntity.tsx:785. Not checked visually.
- Long-term fix: Add min-w-0 to the flex-1 wrappers around truncated text (line 219 and the similar row near 181). Grep for 'flex-1' wrappers containing 'truncate' without min-w-0, or make a small shared sheet-row component that bakes it in. Guard: the existing 320px sideways-spill check with a very long address fixture.

## Six situations
- Signed out: each fixed screen behaves as before unless the bug is about signing in.
- No signal: a failed read or send says so with a retry, never shown as empty, saved or the person&rsquo;s mistake.
- Reload or Back: no saved or typed state is lost; pending sign-in work runs once.
- Second save: a second tap while sending is ignored and is not reported as a failure.
- Account type: unchanged unless the bug names one.
- Off or not loaded: a part that fails to load shows the failed state with a retry.

## Done when
- A new test per bug fails before the fix and passes after it.
- `npm run test:unit`, `npm run lint` and typecheck (tests included) pass.
- The PR body says for each bug: fixed, or what is left and why.
- Push once. Never merge, approve or deploy. Never run `gh api`.
