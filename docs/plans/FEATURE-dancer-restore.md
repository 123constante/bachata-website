# FEATURE dancer-restore
Owner: "check the dancers public page and see what else is missing that we might have skipped." Then: "All four" (Share, sign-up line, public WhatsApp, Facebook), plus new detail boxes, flag, and "Where are your roots?".
Mockup: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (files in plans/dancer-restore-mockups/). No app code until "build this". Switch: off by default.

## Journeys
J1 Visitor opens /dancers/:slug from a shared link, search engine, /dancers list, site search or typed address (an old id address is swapped for the name one): reads, taps a link, leaves by Back (history, else /dancers).
J2 Visitor taps Share: phone share sheet, or link copied, or sheet closed (nothing shown), or "Copy this link to share the page:".
J3 Signed-out or anonymous visitor taps "Create your profile" (box asks "Do you dance, teach or DJ?"), picks dancer, teacher or DJ in sign-up, then comes back to this page.
J4 Signed-in person without both a teacher and a DJ profile opens a page: box "Do you teach or DJ?" + "Add your profile", tap opens "Your areas" (/account/areas, live). With both: no box. While sign-in or roles are still loading, or roles fail to load, the box is hidden.
J5 Dancer opens their own page (also when hidden from the public: access rules let the owner read it).
J6 Visitor taps WhatsApp, Facebook, Instagram or Website: opens in a new tab; page stays.
J7 Visitor switches role tab (Dancer, Teacher, DJ, Team) and lands on the same template.
J8 Dead link, hidden, archived or unfinished teacher: one "We could not find this dancer" box with "See all dancers".
J9 New dancer in sign-up: meets "Where are your roots?", must pick to continue, can search or open All countries, can go Back.
J10 Existing dancer edits profile: same question, old answer already picked, save keeps it.
J11 Raffle winner filling their profile, and the older wizard: same new wording.
J12 Signed-in visitor goes from the box to Your areas, then Back returns to the person's page.
J13 Admin and organiser: no new screen and nothing to do.

## Data sources (read on origin/main and prod, 2026-12-14)
- dancer_profiles read (DANCER_PUBLIC_COLS + styles details): filter is_active not false; access rules also drop archived and not publicly visible, except owner/admin. Has facebook, nationality, avatar, website, instagram. No surname (names come masked from get_public_dancer_names_v1).
- get_public_dancer_extras_v1: bio, languages, whatsapp (only switch on AND number AND another active profile type), going_next. NULL for hidden. Loaded by the route ONLY when dancer_area_gate_v1 is open, 1 time limit; on fail bio/languages/WhatsApp are silently absent.
- get_public_teacher_detail_v1: needs active, not archived, name, PHOTO and CITY; returns whatsapp/phone/facebook unfiltered (we do not show them).
- get_public_dj_v1: needs djing role, active, not archived; photo not required; returns facebook.
- Page switch: VITE_ENABLE_PERSON_TEMPLATE. Today only the loaded page uses the template; not-found AND failed load fall through to older screens (raw error text + ID, no retry). "Dancer not found." thrown = missing; any other error = failed.
- Tabs: get_public_person_roles_v1 + dancer/DJ/teacher reads; a DJ or teacher hiccup hides that tab. Team: get_public_person_organisers_v1 (switch hubOrganiserCard), any failure = no tab.
- Class and event lists: get_profile_event_timeline_v2, limit 1000, ONE row per event (next date, else last past one); page keeps upcoming.
- Signed-in box: my_roles_v1 (signed-in only, raises otherwise; dancer/teacher/dj rows with active). Anonymous session = signed out.
- Real shapes: 256 public dancers; 104 no photo; 61 with roots; 21 with About; 7 show WhatsApp; 3 have Facebook.

## Grid (mocked / TO DRAW / n/a)
| screen | empty | one | many | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|
| Dancer page | mocked | mocked | mocked (long About, max 4 awards) | mocked | mocked ("This page did not load" + Try again; same box for a teacher or DJ page that fails whole) | mocked (not found) | mocked (loading) |
| Teacher page, new boxes | mocked | mocked | mocked (3 class dates) | mocked | mocked ("Classes could not load.") | mocked (not found) | mocked (loading) |
| DJ page, new boxes | mocked | mocked | mocked (event list) | mocked | mocked ("Events could not load.") | mocked (not found) | mocked (loading) |
| Share result | n/a: always has a link | mocked (copied) | n/a: one link | n/a: instant | mocked (sheet or copy fails: "Copy this link" box, link underneath, press and hold) | n/a: public | n/a: no read |
| Sign-up box | n/a: always has words | mocked (signed out; signed in) | n/a: one box | n/a: hidden until roles known | n/a: hidden if roles fail | n/a: hidden with both roles | n/a: hidden until known |
| Role and Team tabs | n/a: one role = as live | mocked | n/a: max 4 tabs | n/a: as live | n/a: failed tab hidden | n/a: public | n/a: as live |
| Roots question | mocked | mocked (picked) | mocked (All countries: today's list, words only) | n/a: list is today's, words only | n/a: words only | n/a: own profile | n/a: words only |
past / cancelled: n/a for all rows except class and event lists, which show future dates only (existing read, unchanged).
No photo with flag (104 dancers): mocked (the initials circle in every shot). Nameless profile: mocked (heading "Dancer", initials DA). Country without flag picture: n/a, the live flagArt.ts has artwork for every picker country including NZ (website#1379). Nothing left TO DRAW.

## Silent decisions (my default)
S1 Signed-out or anonymous: "Do you dance, teach or DJ?" leads to sign-up and returns here. Signed in: "Do you teach or DJ?" opens Your areas (owner picked 2026-12-14). Hidden for people who hold both teacher and DJ.
S2 Share uses the name address (/dancers/slug); "Link copied" line, no pop-up.
S3 WhatsApp only when the dancer switched it on (rule unchanged). Facebook shows when filled in, as Instagram does. STORED-DATA: this puts 3 people's Facebook on show again. Email and phone never shown.
S4 Empty rows and empty boxes are hidden; an empty profile shows one "No dancing details added yet." box.
S5 Styles group Bachata / Salsa / Other; bare "Bachata" or "Salsa" shows as that row with "General"; typed junk goes to Other.
S6 Team tab stays as live (shown when the person has a team). "Going next" stays not shown, as live.
S7 Nameless profile says "Dancer", never "Teacher" (today's bug, fixed here).
S8 Flag: sticker from the mockup, used on dancer, teacher and DJ pages only; other places keep today's flag. Artwork = existing flagArt.ts (every country, owner wants a sticker for everyone); reuse it, draw nothing new.
S9 Long website address is cut with "..." on one line; link still full.
S10 Old nationality answers show as Roots until the person changes them (owner picked). No database change. Required in sign-up (owner picked).
S11 Profile-view counting and breadcrumbs unchanged.
S13 Teacher and DJ pages also get Share and the sign-up box (owner picked "Both"). One same box on all three pages: "Do you dance, teach or DJ?" + "Create your profile"; no role is pre-ticked from the page (owner picked 2026-12-14).
S14 DJ page never says "gigs" (it says "events"), has no "DJ name" row (the heading already shows it), and About me sits above the events. Teacher page: About me sits above Next classes (owner picked).
S12 FEATURE-person-header (designed, not built) also has Share and an invite: this job ships first; that one must reuse these.
S15 Missing person shows the not-found box; any other load error shows "This page did not load" + Try again. No raw error text or ID on screen.
S16 WhatsApp, About and Languages show even when the dancer-area gate is closed (today they silently vanish); if that one read fails, only those rows are hidden.
S17 A failed tab or Team read hides that tab only. A failed server-side load of a fresh page keeps the site's own error page (not changed).

## Build (owner 2026-12-14 "Build this: Pro", after /critique)
B1 Switch: VITE_ENABLE_DANCER_RESTORE, default off. Cloud workers, small PRs (max 5 files / 400 lines each).
B2 Reuse, no second copies: contacts from buildPublicDancerPage (dancer-app/public-page/model.ts), Share from person-page/frame/share.ts (extend its copy-failed toast into the drawn box), invite rule showsJoinInvite (person-page/facts) widened for the signed-in box; one shared block in PersonTemplate for all three pages.
B3 S16 must NOT change what `publicPage` means (DancerProfile.tsx ~264 and loadPublicPage.ts): the template reads extras itself, or switch-off visitors get moved to the V2 page.
B4 Signed-in box renders in the browser only (these pages are edge-cached, app/routes/dancers.tsx).
B5 Roots wording is its own copy-only PR; also organiser/shared/goLiveKeys.ts ("Add your nationality ...").

## Done when
1. A visitor sees Share, flag sticker, boxes in the mockup order, and the "Create your profile" box; a signed-in person without both roles sees "Add your profile" instead, and one with both sees no box.
2. WhatsApp appears only for a dancer who switched it on; Facebook when filled in; never email or phone.
3. Share works with the sheet, with copy, and with neither; closing the sheet shows nothing.
4. A dead or hidden page shows one not-found box; a failed load says so and offers another try.
5. A profile with nothing filled in has no empty rows or boxes.
6. Teacher and DJ pages have the same boxes and flag, and keep their class and event lists, with Share, the sign-up box, and About me above the list. No "gigs" wording on the DJ page.
7. "Where are your roots?" appears everywhere the old question did; picking, search, All countries and Back work, and the pick is never lost on a failed save.
8. With the switch off, every page is exactly as today.
9. Each drawn screen matches the live one at 390x844.
10. A side read that fails (About/WhatsApp, tabs, Team, classes, events, roles) never takes the page down.

<!-- Reference file. Workers: the brief holds the "Inventory first" step (INVENTORY.md in the PR body, with a coverage count). -->
