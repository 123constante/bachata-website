Brief-version: 2
Branch: claude/retire-editor-web1
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 9 files, 900 lines
Design: the frozen drawing on this branch (41cebee5e), folder prototype/retire-old-editor. Real app parts, made-up data. The build matches it exactly.

# Website 1: admin makes a course (A), paste a link (F)

An admin can pick "A course" for the organiser chosen on "Who is it for?". Admins and organisers can paste an event link and get the usual create form filled in. No feature switch; undo = revert the PR. No database change: the server part is live. Typed input is never lost on any error.

## What main lacks
- no screen to paste a link and read it -- grep: p3-link-screen
- the website never calls the link reader -- grep: event-smart-import

## Files
- src/modules/organiser/p3/new/course/views/StartParts.tsx
- src/modules/organiser/p3/new/course/views/StartTile.tsx
- src/modules/organiser/p3/new/CreateStepsV2.parts.tsx
- src/modules/organiser/p3/new/CreateFlow.tsx
- src/modules/organiser/p3/new/NewNightPage.tsx
- src/modules/organiser/p3/new/LinkScreen.tsx (new)
- src/modules/organiser/p3/new/linkRead.ts (new)
- src/modules/organiser/p3/new/__tests__/linkRead.test.ts (new)
- src/modules/organiser/p3/new/__tests__/createAdminCourse.test.tsx (new)

## Drawing and spec
- Your design source is prototype/retire-old-editor/screens/ on this branch (index.tsx and cases.json give every drawn state). There is no other spec.
- First commit: copy each drawn views/ file over its live file (new ones move into p3 under the same name), unchanged. After that only add lines, or put states and data in a wrapper file. A script refuses more than 3 drawn lines removed or more than 15% added. If you cannot stay inside that, keep going and report the file, the count and why. If main changed a live file since the drawing, keep main's lines and report it.
- Add no new styling. Words exactly as drawn.
- Keep the whole prototype folder in the PR.

## Branch
- Rebase onto origin/main first, keeping the drawing commits. Push with --force-with-lease. PR #3923 is already open on this branch: update its title and body, do not open a second one. Do not merge.

## Rules A (screens/admincourse)
- Admin step 1 offers "A course" for the picked organiser; festival stays coming soon as today. Saved with organiser_save_course_v1 for the picked organiser only, never the admin's own first page. The server already lets an admin save a draft course for any live, active organiser, onboarded or not.
- Course drafts kept in the browser carry the organiser id and are never restored under another organiser.

## Rules F (screens/linkpaste)
- supabase.functions.invoke('event-smart-import', { body: { event_link }, headers: { Authorization: Bearer <session token> } }). It saves nothing. Server limits: link starts http(s), at most 1000 characters.
- Answer is 200 { ok: true, parsed } or { ok: false, error }. parsed: title, category (party|class|workshop|masterclass), format (one_off|recurring|course|festival), date_iso, start_time_hhmm, end_time_hhmm, venue_name, venue_id, description, flyer_url, ticket_url, organiser_names[], level, recurrence { mode one_off|weekly|course|custom_dates, weekday MO..SU, interval, session_count, custom_dates_iso[] }. Any field can be null.
- Fill only what is given; leave the rest empty. No prices. The organiser is the picked one, never the one named on the page. Nothing is published by reading.
- States: not a web link (invalid_event_link, event_link_too_long) = "notweb"; monthly money cap or daily cap refusal = "cap"; signed out, 401 = "signedout"; no network = "offline"; anything else = "bad". Read the error codes from the response body, also on non-2xx; if you cannot tell a cap code from another, report it. The link stays in the field on every failure.
- A second tap while reading sends nothing. Reading takes up to a minute; Back during it ignores the late answer.
- The filled form says "link", not "flyer" (drawn NewNightPage).

## Done when
- Every drawn state of your screens renders in the real app.
- Tests cover each save: success, refusal, no signal, second tap. Run the unit tests you touched, typecheck, lint and build.
- PR body lists what you wired, what you did not, and the six situations ticked.

## Six situations
- Signed out: sign in and come back; nothing is sent.
- No signal: say so, keep what was typed, Try again works.
- Reload or Back: saved draft restored, or nothing was saved and the screen says nothing false.
- Second save: buttons off while sending; no duplicate person, date, price or event.
- Account type: admin gets "A course" for the picked organiser; organisers keep today's step 1 plus "Paste a link"; a dancer with no organiser page sees neither.
- Off or not loaded: loading state or the screen as it is today, never blank.

## Prototype checklist
- [ ] Step 1: "A course" (admin)
- [ ] Step 1: "Paste a link"
- [ ] Link screen: field, "Fill the form", "Type it in instead", Back
- [ ] Each link state in cases.json
- [ ] Filled form words say "link"

End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.
