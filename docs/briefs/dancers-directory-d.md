# Brief: dancers directory, job D: build the drawn /dancers page
Brief-version: 2
Branch: claude/dancers-directory-draw (the drawing branch; build on it, PR website#3926 becomes the build PR)
Lane: careful, Opus.
Size: 14 files, 800 lines
Design: https://claude.ai/artifact/J2g39gzVBMwzgRC7MDLTKx (the drawn code at c47c44c8f is the spec)

Owner said "Build this" 2026-12-30. The mockup is FROZEN: any visible difference from it means not done.
First: `git fetch origin main && git merge origin/main`. Never run `gh api`.

## Inventory first
The cases in `prototype/dancers-directory/main.tsx` are the INVENTORY (no INVENTORY.md file is committed). List every
case in the PR body with where the app renders it, and state coverage as "X of Y cases".

## What main lacks
- extends: /dancers is the old Community page, not the drawn sorted shelves -- src/pages/Dancers.tsx
- extends: Tonight has no link that opens See who, and no "add your photo" state -- src/components/tonight/MeetBoxes.tsx
- extends: the edit profile partner line does not say who can see you -- src/modules/dancer-app/screens/edit/EditScreen.tsx
- extends: the server HTML list is not the new listed-dancer rule -- app/lib/peopleListRows.ts

## Already live (admin migration 20270328100905, read it before typing data)
- `get_dancers_directory_v1(p_city_id uuid default null)` returns {dancers[{id, first_name, avatar_url, nationality,
  city_id, city_name, city_active, dance_role, favorite_styles, languages, joined_at}], plans}. Newest first; teachers,
  DJs and hidden records already left out. plans is null without a city, else {tonight{count, ids},
  festival{event_id, name, count, ids}|null}; ids are null when signed out.
- `get_tonight_meet_v1` and `get_partner_seekers_v1` return `viewer_needs_photo`.

## What to build
1. Move `prototype/dancers-directory/DancersScreen.tsx` and `dancers.css` into `src/modules/dancers-directory/`
   unchanged except small additions (git must show a rename). Do not restyle or reword. Delete the rest of the
   prototype folder before the last push.
2. A container renders it from the RPC: one read, typed, malformed reply = failed state. Never fall back to showing
   unfiltered people. City = /city/:slug URL, else stored city; picking a city updates what is stored/URL as the
   teachers page does. Cities and counts come from the dancers list; a switched-off city (city_active false) is not
   pickable and its dancers show under Other cities. Signed out, counts come from plans.*.count. Out tonight and
   festival rows follow the drawn 3-or-more rule.
3. Clean languages and favorite_styles to one known list in a data file (case variants, "en"/"es", junk), so one
   language or style never makes two rows. Test with those variants.
4. "New" badge = joined_at within 48 hours. Card names are first_name. Cards are real links to /dancers/:id.
5. mine: the same NotListedCard / ListedLine logic the Community page uses. Nothing for a teacher or DJ.
6. Sign-up from the page (partner, tonight, festival, "You?", empty state): use the app's real sign-up with its
   return mechanism (`stashPendingReturnTo`, `buildSignInHref`), not a `/join` route that does not exist. partner
   returns to `/tonight?see=who`, tonight and festival to /dancers with the Plans tab on.
7. `/tonight?see=who` opens See who (signed out: sign-up, then there; not looking: the existing ask). Read it once
   and clean it from the URL the way Tonight handles its other one-off state. `viewer_needs_photo` true = the drawn
   "Add your photo to see who" sheet (`Extra.tsx`, who-photo), button goes to the photo edit; the partner box shows
   blank faces.
8. Edit profile "Dance partner" row and save toast (P869): "Dancers looking for a partner can see you." only when
   city, photo, active, public and dancer role are true, else say what is missing, wording as drawn for no photo
   (Extra.tsx row-can / row-photo).
9. Invite tile: phone share sheet, else copy link, as drawn.
10. Server render and SEO: keep URL /dancers, its title, canonical and ONE H1 "Bachata dancers in London"; better
    meta description; server HTML lists every listed dancer (same RPC) as a real link. The drawn client h1 stays as
    drawn. Teachers/DJs/organisers strip = real links; their /dancers/:id pages stay in the sitemap.
11. /dancers no longer reads the communityPage flag or DancersLegacy. Delete only code that now has no importer
    (NotListedCard and community.css stay) and the tests of deleted code.

## Files
- src/modules/dancers-directory/ (new: screen, css, container, data mapping, tests)
- src/pages/Dancers.tsx
- app/routes/list.dancers.tsx
- app/lib/peopleListRows.ts
- src/pages/Tonight.tsx
- src/components/tonight/MeetBoxes.tsx
- src/components/tonight/SeeWhoPanel.tsx
- src/modules/dancer-app/screens/edit/EditScreen.tsx
- prototype/dancers-directory/ (moved, then deleted)
If another file is truly needed, use it and name it in the PR body.

## Six situations
- Signed out: rows of people by role/style/language; Plans shows numbers and blank circles only, never a name, photo or id of anyone going
- No signal: failed state with Try again, typed name kept; never "no dancers"
- Reload or Back: tab, name text, opened row and city kept, as drawn
- Second save: n/a because nothing on /dancers saves; Edit and looking switch saves are unchanged
- Account type: teacher and DJ viewers get no finish card and are not listed; organisers who dance are listed
- Off or not loaded: skeleton while loading, no switch; undo = revert the PR

## Checks
Table-driven tests for the shapes: no role, no style, no language, one dancer, city with nobody, switched-off city,
signed out vs signed in, festival null. Run unit tests, typecheck, lint, knip and every CI step that applies before
the last push. Phone check at 390x844 against the drawn cases, nothing spills sideways at 320. PR body from the
template with "Verified on real data" and an honest "Not verified".
