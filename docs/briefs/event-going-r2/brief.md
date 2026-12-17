# Event page round 2: top of page as boxes (look change, no switch)

Brief-version: 2
Branch: claude/event-going-r2
Size: 12 files, ~600 lines (one job: one screen, cannot be split)
Model: sonnet
Base: origin/main c585e131b (or later main)

## Design (frozen, owner said "build this")
On branch `brief/event-going-r2` (`git fetch origin brief/event-going-r2`, then `git show`):
- `docs/design/event-going-r2/mockup.md`: the approved mockup HTML/CSS/JS (images replaced by `data:STRIPPED`).
- `docs/design/event-going-r2/spec/<case>.json`: exact CSS, sizes and text per state (390x844). `docs/design/event-going-r2/spec/_index.json` lists the cases.

Build from the spec and mockup CSS, not from this description. Where this brief and the mockup disagree on a look, the mockup wins; say so in the PR body. Image parts of the mockup stand for the unchanged live page. The white state-switcher bar is mockup-only.

## What changes (code: src/modules/event-page/bento)
1. Top of page = separate boxes like the rest of the bento: flyer left (keeps gallery button and image rotation), date + city then venue on the right, then two boxes "Get directions" (📌) and "Add to calendar" (📆). Emoji hidden from screen readers. Whole venue box opens the venue page.
2. Remove the old Directions / Calendar / Share row (EventQuickActions), the tap hint sticker above the grid, and the flyer's own share icon.
3. Share = icon only (~20px, tap area 44px) at the page top right; same share text as today. Keep click record `bento_quick_row` for share and `bento_quick_row:directions` for directions. Ticket, chat and calendar records unchanged.
4. No "Something wrong?" under the venue box (the bottom-of-page link stays). The VenueFeedbackSheet must not break elsewhere.
5. Bottom bar: BentoPage never sends `directionsUrl` to EventStickyActionBar. No ticket link = no bar (check with flag eventSheetBar on and off). Do NOT edit EventStickyActionBar.tsx.
6. Two new boxes show regardless of eventSheetBar and of the bar's kind. Hidden when the night is past, ended, cancelled or paused. Missing directions URL or missing start time hides only that button and the other takes full width.
7. Going box (RsvpBlock): signed out, guest, unfinished profile and no profile all show a plain "I'm going" button with no reason line. The reason shows only in the pop-up (texts in mockup). Signed out / guest: existing AuthPromptModal (Sign in / Create account / Continue browsing). Unfinished / no profile: pop-up with the profile step button and Continue browsing. Remove the "Your first name shows here when you tap." line.
8. The going auto-save intent (goingIntent) is stored on the pop-up's Sign in / Create account tap, not on the "I'm going" tap. Closing the pop-up (X, outside, Escape, Continue browsing) stores nothing and saves nothing. After sign-in a complete profile is saved once, for that night only. All other rules in src/modules/going stay.
9. Rating box title is the fixed text "Dance level at the Social" on every night type, styled as in the spec (gap under the venue box as drawn).

## Keep unchanged
Festival page and festival hub (GoingButton, their words), organiser screens (GoingPeopleSheet), EventStickyActionBar, AuthPromptModal behaviour for its other callers. Promo codes: promo box takes the city box's place as today. Courses, video, sign-up rule, raffle boxes unchanged below. Cancelled strip, ended/paused labels, loading shimmer, hidden-block packing rules keep working. No DB, RPC or new read. No new dependency. No switch.

## Inventory first
Before building, write INVENTORY.md listing every field, state and element (admin app, current Website, public event page: file:line cited, spec case cited, GAPs listed), end with a coverage count, put that count in the PR body, keep the file out of the commit.

## Tests
Tests first for behaviour: no ticket link = no bar (flag on and off); past, cancelled, paused = no directions/calendar boxes; signed out / guest / unfinished / no profile show "I'm going" and the pop-up; closing the pop-up stores no intent. Update tests that assert the old row or labels; never delete a test's intent without a replacement.
Widths 320, 390, 768, 1280: long venue name and address wrap, never cut the buttons.

## Screen check
Add `scripts/screen-check.event-r2.cases.mjs` (new; same export shape as scripts/screen-check.cases.mjs; docs/screen-check.md) for the mockup states, using the spec keys. Run it until exit 0 on the changed parts. An exception needs a written reason and is only for browser defaults, fake-data text or a stand-in image for the unchanged page; never to hide something a person can see. A case you cannot stage or match: leave it failing and say exactly why in the PR body. Never edit the comparer. All network stubbed; no prod reads or writes.

## Done
PR body: coverage count (states built / cases in _index.json), final screen-check output, anything not matched.
Checks: tsc, npm run lint, knip, npm run test:unit for touched areas. Early pushes carry [skip preview].

## What main lacks
- changes: top of the event page as boxes, fixed rating title, going pop-up wording -- grep: Dance level at the Social

## Files
src/modules/event-page/bento/BentoPage.tsx
src/modules/event-page/bento/EventQuickActions.tsx
src/modules/event-page/bento/TapHintSticker.tsx
src/modules/event-page/bento/blocks/CoverBlock.tsx
src/modules/event-page/bento/blocks/VenueBlock.tsx
src/modules/event-page/bento/blocks/DateBlock.tsx
src/modules/event-page/bento/blocks/CityBlock.tsx
src/modules/event-page/bento/blocks/RsvpBlock.tsx
src/components/AuthPromptModal.tsx
src/modules/going/goingIntent.ts
src/modules/event-page/bento/__tests__/primaryKind.test.tsx
scripts/screen-check.event-r2.cases.mjs
