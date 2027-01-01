# FEATURE: teacher area + joining screens redraw
"Wrong now: old/messy, too much to read, unclear what next; must be easy: finish profile, share page, see classes, join/claim." New layouts, today's look, one thing at a time.
Mockup: https://claude.ai/artifact/8ZU92tPyDcaujZ4R55DzQZ (plans/teacher-area-mockups/journey.html). Facts: INVENTORY.md, PLAN.md. Public list and public teacher page not in scope. DJs get the same area screens.
## Journeys (actors: visitor, signed-in dancer, teacher/DJ, organiser who sends links, admin)
1. New teacher: Home "Join" popup or /teach -> find name -> "Is this you?" -> email + code -> questions -> finished -> teacher home. Popup "Join free" leaves to dancer sign-up; Close leaves to the calendar.
2. Not listed: /teach (or "not listed" link on /teachers) skips "Is this you?". Signed in: skips email + code.
3. Public teacher page "Is this you?" -> claim; "Edit my page" -> teacher area.
4. /teachers "Add your styles" -> /teach/questions?add=1 or /teach.
5. Organiser-shared class invite /join/class/:token (signed in or out) -> levels -> "You're on the class".
6. Organiser-shared claim link /claim/teacher/:token -> "It's yours", or "We'll check it's you" -> Done. | 7. Admin-made link /claim/teacher-link/:token -> email + code -> home (may go to questions first).
8. Returning: Your areas row or role pill -> Home -> All my details -> one row per screen -> Back. | 9. Home -> My classes -> class row opens the live event page, or Share sends it. Home -> Share my page -> Share or See my page.
10. Teacher area open with name/city/dance role/photo missing: profile check, one thing per screen, one save at the end (a failed read opens the area). Questions redirect first when a must-have answer is blank; it returns to Your areas, not the asked screen.
12. Signed out on any area URL -> /auth with returnTo -> same screen. Sign-up resumes a claim or class link.
13. Emails to us (claimed, "this is mine" report, same name): the claimed one links to /teacher-claim/undo/:id -> undo.
14. Also in: event go-live link (details with returnTo, Back returns to the event, every row screen carries it); organiser "It's live" offer -> teacher/DJ details; home, /app, account, reminder email, dancer sign-up "I teach", sign-in callback -> questions.
15. Claim link also serves DJs and dancers (lands by role); signed in by Google/password proves email first; own used link reopened; class join with no usable profile shows the set-up card. No QR entry. Leaving: done button, header Back, discard sheet on unsaved edits, calendar link, closing the tab mid-join (typed input kept).
## Data sources (prod definitions read 2027-01-01)
- my_roles_v1: teaching role active; "complete" = active + teacher requirements. my_role_details_v1 / save_my_role_v1: own profile; 60 saves/hr; adds a role if absent, NEVER switches an inactive one back on; returns no levels taught.
- my_teacher_lessons_save_v1: active teacher only; area 100, offer 140, miles 3/5/10/20. my_lineup_appearances_v1: today onwards (London), cancelled and non-public removed, no limit; screen shows first rows then "Show all".
- my_profile_progress_v1: steps for intended or active roles, skips declined; ring worked out on the phone. my_dancer_edit_v1 / save_my_dancer_profile_v2: own profile (photo, city). "Live" = role + photo + city.
- profile_complete_v1: first name, city, dance role, photo. ensure_my_teaching_role_v1 (profile check, details): exact same name = possible_duplicate. v2 (questions) has "not me". 60/hr. search_unclaimed_teachers_v1: 2-80 chars, active, unclaimed, not archived, by name, LIMIT 10, 120/hr, NO photo/city filter.
- get_public_teacher_detail_v2: needs first name, photo AND city (42 of 119 unclaimed teachers fail). teacher_page_state_v1.
- claim_listed_profile_v1 (10/day account, 20/day page); report_teacher_page_taken_v2 (5/day); unclaim_my_claim_v1 (own, 24 h). | peek/redeem_class_invite_v1: 20/10 per day, needs exactly one active teacher profile. peek/redeem_teacher_claim_link_v1: redeem 10/day, links only on email or Instagram match, else "requested"; peek can say "taken".
- peek/redeem_teacher_admin_claim_link_v1: emailed-code session; 10 bad tries/hr. admin_teacher_claim_v1 / admin_undo_teacher_claim_v1: admins only, undo only while "claimed".
- search_cities_any_v1: every city incl. switched-off, name or alias, empty box = first 10 (GB first), max 50.
- Photo (AvatarUpload): face check, upload to storage, refused if the account changed; Remove only empties the field.
## Grid
Columns past and cancelled: n/a for all rows, because the only list (classes) has both removed by the server. Columns loading, error, slow phone: one standard design for all rows (METHOD step 9), drawn in the mockup.
| Screen | empty | one | many | no access |
|---|---|---|---|---|
| Teacher home (and DJ) | mocked | mocked | mocked | mocked (add area / said no) |
| My classes / My events | n/a: none = box not tappable, opens Home | mocked (3 rows) | mocked (Show all 12) | mocked (signed out) |
| Share my page | mocked (hidden page) | mocked | n/a: one page | mocked (signed out) |
| Edit details rows + one-row editors, Discard sheet | mocked | n/a: one record | mocked (style ticks) | mocked (signed out) |
| Your photo | mocked | mocked | n/a: one photo | mocked (signed out) |
| Private lessons | mocked | n/a: one record | n/a: one record | mocked (switched off) |
| Profile check | mocked | mocked (one thing missing) | n/a: one record | mocked (dancer profile first) |
| Add area / Switch sheet | n/a: fixed choices | mocked | n/a: max 3 areas | n/a: signed-in only |
| Join popup, first name screen | mocked | n/a: form | n/a: form | n/a: public |
| Find yourself + "Is this you?" | mocked (not listed) | mocked | n/a: server stops at 10 | mocked (taken) |
| Email + code | mocked | n/a: form | n/a: form | mocked (code refusals, too many tries) |
| Join questions | mocked | mocked | n/a: fixed lists | mocked (one question first) |
| Finished screens (4) + "We'll check" | n/a: confirm only | mocked | n/a: confirm only | mocked (switched off, dup) |
| Class join / claim teacher / claim link | mocked | mocked | n/a: 4 levels | mocked (used, dead, taken, already linked) |
| Undo claim | mocked (no claim) | mocked | n/a: one claim | mocked (wrong account) |
## Saves and sign-in: six situations (all save code is the live code)
| Save | signed out | no signal | reload/back | second save | account type | off / not loaded |
| Row, photo, lessons, profile check | sign in, same screen | "did not save", typed kept | typed kept; Discard sheet | button off while saving | teacher/DJ words; no role = add area | "switched off" / "not on yet" |
| Join, code, claim, class join | ask email + code | message, typed kept | typed kept | already done = says so | other account = refused reason | dead/used/taken link screens |
## Silent decisions (defaults)
- Questions and order as live; only layout changes. Nothing new stored. All live messages and link checks kept. Levels taught: set only on class join. Taken claim link says "Already claimed" (live bug, fixed here). Photo check and Remove as live; a refused photo keeps the old one.
- Private lessons rows show only while their switch is on. "Not me? Undo this" gone from "You're in" (owner click).
- My classes opened by address with nothing to show goes to Home. Closing the phone's share menu does nothing.
- Edit details, My classes, Share my page and each row have own address, so Back and reload stay put.
- OWNER 2027-01-01: switched-off teacher opening a class link sees "Your teacher page is switched off. Message us." | OWNER 2027-01-01: same name at profile check keeps "Message us and we will link them".
- OWNER 2027-01-01: one release, everything at once; "one thing at a time" replaces "one form". One "Your photo" screen for teacher + DJ; other doorways later job.
## Build rules (critique, checked in code 2027-01-01)
- Row save sends only its own field. Suggested styles stay unsaved until the styles row is saved. A hidden page is switched on by Save even with nothing changed (live rule). DJ page: no photo/city needed; only a saved DJ detail switches it on.
- Keeping typing over reload is NEW work (details memory-only, class join keeps nothing): reuse teacher-way-in/draft.ts.
- Keep: half-saved "Saved / Not saved", signed-out-while-typing return, DJ WhatsApp stays hidden.
- teacher-way-in parts also show on dancer screens (setup-profile/MoreQuestionsFlow): walk those too. | Open PR #3865 edits TeacherProfileCheck, AreaRoutes, words.ts: parked; this job first. No switch: layout only; walk with real saves, then everyone.
## Home = "Three doors" (owner click), order: finish (hidden), wait, tell, add what is needed, share
- Header Calendar, bell, role pill (opens Switch). Live + class: date, name, Tell my students, boxes My classes N / Share / My profile "N left" or "All done".
- No class: Send your page to organisers + Share; boxes "None yet" (not tappable), My profile. Not live (DJ, or failed check read): "All my details", no share.
- Hidden with classes: step + quiet Tell, My classes stays. Next date beats missing styles/music/DJ name (DJ needs name AND music).
- Next event has no page: big date = next; Tell shares the later one and names it. Line-ups loading: skeleton. Failed while hidden: finish wins.
- Details failed: keep classes, no Live/Hidden word, no profile box. Profile count = live measure (look/words.ts). After go-live Home is the confirmation.
- OWNER 2027-01-01 (critique 2, "Different"): check page = one thing per screen, only the missing ones; Home loses its photo/city steps. New row/classes/share addresses must join areaPaths (no site header/nav), with tests. teacherArea.css also dresses the Switch sheet (dancer, organiser headers): new class names, walk them. Update tests/e2e/restyle-a-walk.spec.ts (not gated) and areas.screens.test.tsx.
## Drawing fixes 2027-01-01 (drawing published, version 1798790178-7321)
- OWNER "fix all 11": third private-lessons screen saved = lessons Yes; tell screen button "Next"; "N of 6 main details added"; share the later event by name when the next has no page; Live/Hidden once on Edit details; one "Your photo" words (q3, editor, profile check); invite/class/admin link one button, invite says email only; no "Skip for now" on the private-lessons question; "Message us" once on profile check; one "Message sent" screen ("write back by email"); "No, I do not teach" at top.
- Problem hunt fixes: home count matches list; hidden Share names only what is missing, no "See my page"; photo error clears on a new photo, one picker; "Do you teach/DJ?" text says what Yes does; "Finish your page" says check city and save; calendar link on Find yourself; ask-lessons screen drops repeated lines, fills in saved WhatsApp/Instagram; skipped lessons show "Not finished"; no title repeated as heading.
- Class-join set-up card and half-saved "Saved / Not saved": stay exactly as live, not drawn.
- OWNER 2027-01-01: "Add my teacher area" then "Do you teach bachata?" KEEPS asking (text says what Yes does).
## Done
1. At 390x844 every main screen matches the mockup; nothing spills sideways at 320. (2) Each screen has one main thing and one orange button.
3. A new teacher gets from Home "Join" to a live page with the same answers as today. (4) Typed input is never lost on any error, reload or Back.
5. A wrong or expired code shows a message and keeps what was typed. (6) A teacher with no classes sees "Send your page to organisers" + Share; with a class, the next date very big + "Tell my students".
7. A taken claim link says "Already claimed"; a dead one says to ask the organiser. (8) A switched-off teacher opening a class link is told so, with "Message us".
9. Saving an untouched row on a live page sends nothing; signed out goes to /auth and returns to the same screen. (10) DJ area uses the same screens with DJ words, never "students".
