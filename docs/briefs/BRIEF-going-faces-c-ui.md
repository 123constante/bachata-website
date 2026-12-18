# BRIEF: who's going faces, the screen (job C of 3)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/going-faces-c-ui from main
Lane: careful, Opus. New screen from a frozen mockup, sign-in gate, no switch (owner: undo = revert the PR).
Design: frozen mockup, built from SPEC files (below), never from a description.
Size: 14 files, 1300 lines (cap 15 files / 1500 lines; if you need more, stop and tell the orchestrator)

Owner request (his words): "All we are doing is changing the faces, the line underneath it, and the behavior when people click on the pictures, and then it shows a blurred out sheet and prompts people to sign up."

## Read first
- Spec files (exact CSS, sizes, text per case): C:/Users/ecual/.claude/plans/specs/who-going/ (six cases: signedout-tile, c1..c5; each .json + .png; _index.json). Build from the .json. The PNGs came from a different PC: use them as a guide only.
- Mockup (frozen, do not edit): C:/Users/ecual/.claude/plans/who-going-avatars-mockups/who-going.html
- Feature file (all owner answers, grid, done criteria): C:/Users/ecual/.claude/plans/FEATURE-whos-going-faces.md (read ALL of it). If those paths are unreadable from the cloud, stop and say so; do not guess the design.
- Database shape (already live on prod, admin PR 3607): docs/design/whos-going-faces-db.md on admin main (123constante/bachata-admin).

## Files
src/modules/going/goingRpc.ts
src/modules/going/useNightGoing.ts
src/modules/going/GoingPeople.tsx
src/modules/going/GoingButton.tsx
src/modules/going/goingCopy.ts
src/modules/going/GoingSheet.tsx (new)
src/modules/event-page/bento/blocks/RsvpBlock.tsx
src/modules/going/__tests__/ (new + updated tests)
e2e 390x844 check (new)

## Inventory first
Write INVENTORY.md in your handover notes: every reader of get_nights_going_v1 and every place the Website shows a "going" count or faces (event page RsvpBlock/BentoPage, GoingPeople, useNightGoing, dancer-app NightsScreen/nightsGoing, HomeScreen/homeGoing, DancerDashboard, FestivalHubGoing, organiser NightHub/P3Going/OrganiserGoing), file:line cited, with which RPC each reads. List GAPs. End with a coverage count.

## What main lacks
- changes: faces tile + name line + people sheet + sign-up gate on the event page, on the new count function -- grep: get_nights_going_people_v1

## What to build
1. src/modules/going/goingRpc.ts: wrapper for `get_nights_going_people_v1(p_occurrence_ids uuid[], p_limit int default 8)` -> `[{occurrence_id, going_count, people:[{kind, dancer_profile_id, first_name, photo_url}]}]`. `kind` is 'dancer' or 'initial'. Parse every reply, never cast. Same errors as the old wrapper (invalid_argument, too_many_ids). Signed out: first_name, photo_url, dancer_profile_id are null, order and count are the same as signed in.
2. Event page (src/modules/event-page/bento/blocks/RsvpBlock.tsx, src/modules/going/GoingPeople.tsx, useNightGoing.ts) reads the NEW function and shows the "7 going" number from it (the bigger count). Keep "7 going" as is.
3. Tile: clear faces for everyone (photo when photo_url, else initial circle). Name line under them: "Ana, Leo and N others · See all ›" = first two people WITH a photo; signed-out viewers see the names blurred (the server sends none: draw placeholder text blurred). Cases as in the grid in the feature file: empty, one ("Ana is going"), many (max 5 faces, +N), past ("N went"), cancelled ("N had said they were going", no See all), loading, error (retry), slow phone (button usable before faces load).
4. Tap on faces or the line opens the sheet (full height, scrolls, first 200 then "+N more"). Signed out: blurred faces, no names, sign-up gate with Google and WhatsApp as in the spec; after sign-in return to the SAME night with the sheet closed. Close / scrim / back closes it, page as before. Signed in: names; a face whose kind is 'dancer' opens the dancer page; kind 'initial' opens nothing (initial circle, no link). Use the existing sign-in route/component that GoingButton's onSignIn uses; do not build a new sign-in.
5. Going button: after tapping "I'm going" it reads locked "You're going", NO Undo, no tap-to-undo, hint gone. UI only: do not change set_my_going_v1 or any server rule. A cancelled night keeps the name-off control.
6. Dancer app lists (nightsGoing.tsx, homeGoing.tsx): owner wants the bigger number there. They read get_my_going_v1, which is NOT changed by job B. If the bigger number cannot come from an existing function without a database change, DO NOT build it: leave those screens untouched and list it under "Not done" in the PR body.
7. Do NOT change: organiser screens (NightHub, P3Going, OrganiserGoing totals) keep get_nights_going_v1 and the old number; FestivalHubGoing untouched; the calendar (job A removed it); GOING_CHECKIN_ENABLED not flipped. Lineup and host are job D: leave the function's named place alone.

## What can go wrong: one test each
1. Signed out: no name or photo appears anywhere in the DOM or the rpc payload handled; names blurred; sheet shows the gate; Google and WhatsApp buttons present; Close, scrim and back each close it.
2. Sign-in fails or is abandoned: gate stays or sheet closes, page unchanged, nothing typed or chosen is lost.
3. Sign-in success returns to the same night, signed in, sheet closed.
4. Signed in: names show; 'dancer' face links to /dancer page; 'initial' face and a hidden-profile person do not link.
5. 0, 1, 2, 5, 6, 200, 201+ people: line text and "+N" correct for each.
6. Past and cancelled nights: copy as in the grid; cancelled has no See all and no invite.
7. Read error: retry button; the going button still works. Slow phone: button usable before faces load.
8. Tap "I'm going": locks, no Undo anywhere; error from set_my_going_v1 leaves the button as before and shows the existing message.
9. Count shown on the event page equals going_count from the new function; organiser screens still call the OLD function (assert).
10. Layout at 390x844 and 360x640: tile, line (long names truncate), sheet scroll; measured, not eyeballed.

## Done when
`npx tsc --noEmit`, the tests you touched, `node scripts/check-knip.mjs` pass. Add a 390x844 e2e/visual check that fails on old code. PR body MUST have: ## Verified, ## Not verified, ## Phone QA (measured, or NOT RUN with reason), and the case-by-case spec match list (each of the six cases: matched / differs and why). Regenerate Supabase types for the new function if the repo's script allows; else say so.
Open the PR with gh as bot (GH_BOT_TOKEN), not the GitHub MCP tool. Do not ask for merge outside a merge window. Stop after the push and report.

PR BATCHING (docs/pr-batching-policy.md): ONE branch, ONE PR, push ONCE when finished; fix your own mistakes on this branch first; run every CI step yourself and report it in the PR body; if the PR would be under ~50 lines, stop and tell the orchestrator. Website pre-push gate can fail in cloud sandboxes on tests that are also red on main: do not bypass; report the exact failing tests and stop.
