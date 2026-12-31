# Course for everyone: code map (2026-12-31)
`course-everyone-screens`. Data facts come from FEATURE.md "Data sources" (traced 2026-12-31) plus a read of the web files named below.
No database was queried for this drawing. "NV" = not verified.

## Files here
src/modules/organiser/course/screens.tsx and course.css (the app's own screens: answers and flags in, taps out) | data.ts (made-up data) | main.tsx (the pretend app: screen order) |
cases.json (124 cases) | build.mjs > app.html | walk.mjs > spec/ | mock.ts, index.html (mockup plumbing).
Open `app.html` for the whole journey; `app.html#<case key>` for one case.

## Screen -> reuse -> missing
Header and footer everywhere: AppChrome (GlobalHeader navV3, GlobalFooter). Frame: the p3 onboarding classes (ObShell's back, bar,
title, button), `modules/organiser/ui` (Card, SummaryRow, EmptyState, ErrorState, LoadingShapes, SlowSignal, NoSignalBanner), ObSheet.

| Screen | Reuse | Missing (server read, save, web) |
|---|---|---|
| Home icon | NavV3Bar | Fifth "Add event" button (build swap in build.mjs); "Carry on with your course" from the phone draft. |
| Type card | - | New. Other kinds keep today's screens. |
| Flyer / link start | shared/flyerModel FLYER_ACCEPT; useFlyerRead; event-smart-import | Signed-out start; QR read from a photo (jsqr adapter); flyer kept on the phone (today memory only, lost on reload). |
| Email before read, code | EmailCodeProof, ConsentLine, p3 door CodeStep | Read for a person with no page: event-flyer-read and event-smart-import answer "not_organiser" today. |
| Reading, refused, limit | event-flyer-read (5 good reads / 15 tries a day, month cap) | Own small pot, 2 reads a day for new people, per-connection limit (owner yes, SQL/function). |
| Check page | p3 ReviewScreen idea | New: ticked and orange "Add" lines, one shared list (LINES in screens.tsx). |
| Name, photo | photo upload of the door | Photo needs a saved series first (save, upload, save); phone copy until then. |
| Venue, add, same place | get_organiser_venue_options_v1; get_public_venues_list_v4 (signed out); VenueAddSheet; door "same place?" | organiser_create_venue_v1 needs a page: typed venue kept, created at Publish. |
| Days, classes, money | organiser_save_course_v1 (2-16 classes) | Own time per weekday: the save takes ONE programme for all classes, needs database work. |
| Level, teacher | organiser_search_people_v1 (limit 20, needs a page) | "I teach it" before sign-in; search only after. |
| Page name, town, photo | create_organiser_profile_v1 (needs dancer profile, unique name, 3 a day, no photo) | Profile step that returns to the course (returnTo.ts takes saved events only); one call beside organiser_setup_v1 so page, venue, course go live together or not at all. |
| Two pages | organiser_home_v1 (owner + manager pages) | none known. |
| Live, share | dash/shareLinks, flows/Done | Card payments after (Stripe, existing). Owner told of each new publish, can hide it. |
| Not finished yet | organiser_home_v1 drafts | Signed out: phone only, moved to the account once after the code. |
| See page | BentoPage is the real page | Drawn with organiser cards, NOT the real BentoPage. |
| Edit | check-page lines; v2 editor | Drawn as the same lines; which editor screens it opens: NV. |
| My events | r4Model tabs (Events / Money / More), r4.css | Real Events screen (R4HomeMatch) not mounted; a row and Add button stand in. |

## What the app must keep (Reload or Back)
- Every answer, the flyer or link picture, what the read found, and which screen is open, on the phone before the email step.
- Back is one screen and never empties a field. Reload reopens the same screen. A code link opened in another tab loses nothing.
- One key per draft: Publish tapped twice or retried makes one page, one venue, one course.
- A late read reply fills only empty answers (as `found` does in main.tsx); it never overwrites typing.
- 25 open drafts / 20 a day limit, taken page name, blocked page: plain words, the draft stays.

## Cannot match the sketch exactly
- The sketch's own header is replaced by the real site header, as asked.
- "Not finished yet" is also a row on the type card for a signed-in person with something unfinished (the sketch reaches it from "Finish later" only).
- Date and time boxes are the phone's own pickers, so their format follows the phone.
