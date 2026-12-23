# Handover: organiser front door, site job 1 (the door and the set-up), ticket dt_946c79ed2c65

Status: PARTIAL. Stopped at the context gate (36%). Branch . Brief: 
and  on  (Brief-version 2). The switch  is off.

PR: this session did not open one.  is refused here (GraphQL) and the task forbids . The push of a
 branch lets the bot open the PR (bot-pr.yml); paste the "PR body" block at the end of this file over its TO FILL
body. Both body checks pass on that block (check-pr-real-data-verified, check-pr-phone-qa).

tsc run on the slice head: 0 errors in branch files (0 in the whole project). Vitest green: catchallClientPaths,
eventRootForward, accountRouting, trackAuthStep contract, venueAdd (116), venueAdd.flag.

## Done
- Switch, flag expiry (2027-01-08),  +  (lib/accountRouting), the three addresses
  in AnimatedRoutes (off: /add-events -> /start-organiser; on: the door, and /start-organiser + /account/new -> /add-events),
  catchall list, reserved root name, old-photo list. NOT on the dancer-gated list.
- Nine  funnel steps + fixture re-pinned from production; the count pin in trackAuthStep.contract.test.ts 11 -> 20.
- : doorModel.ts (answers, phone checks that mirror the live function, payload, THE refusal
  table  + , storage with ), doorApi.ts (town search UK only, venue check, the one save,
  uploads, error report), screens.tsx (12 screens, prototype markup), look.css (every rule under ), DoorPage.tsx.
- VenueAddSheet  prop (off by default): never calls createVenue, runs the injected nearby check, hands the place back
  through onPickNew (, ); photo/website/dancer-fact tiles are hidden in hold mode.
- EmailCodeProof  (off by default; extra file, needed for "reload on the code step sends no second code").

## Left (in order)
1. Tests (none written yet): the whole "Tests required" list of the brief. Suggested files next to the code:
    (table test: every contract reason and detail -> step + line; unknown -> standard
   line; payload; storage/resume/another account),  (every selector starts with ),
    (double tap = one call; retry sends the same key,  ends on "You're live"; name taken;
   upload ok but save fails; resume per step; date passes; signed-in dancer skips email; page owner -> organiser home; UK
   towns only + unknown town line; funnel once per step),  (hold = no create call;
   default unchanged), a routes test for switch off/on, and assert typed input is kept in every failure test.
2. Emailed-link path is NOT fixed. Trace (run against the real page): a NEW account from EmailCodeProof's link
   (, no ) lands on /add-events but the finish-profile hop is armed
   (AuthCallback.tsx ~:288) and ProfileCompletionChrome then sends it to /finish-profile; with  on it
   lands on  instead (~:306,  ~:159). A returning account with
    loses the returnTo (auth-otp-routing , TASK_PATHS). Planned fix:
   in AuthCallback compute  and skip
   both the hop arming and the poster for it; add "/add-events" to TASK_PATHS. Two extra files (AuthCallback.tsx,
   auth-otp-routing.ts): say why in the PR body. Test in the style of src/pages/__tests__/AuthCallback.poster.test.tsx.
3. Walk at 390x844 and 320 (all 12 screens, add-venue sheet in hold mode, date/time pickers), fix in-PR. Overflow helper:
   tests/e2e/helpers/organiserFake.ts ; 320 pattern: tests/e2e/walk-p3-w4b2-page.spec.ts.
4. CI items found by research (not yet handled):
   -  : a css asset reachable only through a lazy import fails unless
     listed. look.css is such a file and scripts/** is do-not-touch in the brief: needs an owner word, or import the css
     another way.
   -  bans  outside its allow-list: doorModel.ts  reads .
   - knip: exports nothing imports yet (several in doorModel.ts) fail until tests use them; run knip: 566 findings, baseline 557..
   - hook-lint lints changed files under prototype/ too:  and  are one
     eslint error each, and the brief says the prototype stays unchanged. The  New York leg will be red (not required).
   -  scans src/modules/organiser: no weekday/month short literals, no raw curly punctuation.
   - Already red on unchanged main (do not chase): check:p3-refusal-reasons, lint:architecture, check:images (incl.
     VenueAddSheet.tsx:365), check:rpc-typing, wallclock-brand, the mojibake grep (prototype/page-details), bundle-budget.
   - The PR is merge tier A (it holds a .sql file): owner approval, no auto-merge.
5. PR body: per-job CI table, final coverage count, preview URL; then the  marker commit.

## Decisions taken (owner can flip)
- Signed-in people do not see the door screen on arrival: no page -> name step, a page -> organiser home (brief item 4 read
  as "who sees what at the address"). Back from the name step shows the door.
- Upload buckets: logo -> , flyer -> . The brief's premise is wrong: the page photo editor and the flyer
  editor use Supabase Storage (, ) that need an existing page or event, not uploadToR2.
  The upload function (read from production) accepts only images, events, venues, avatars, teachers, venue-videos; any
  signed-in account writes under , 10 MB. Re-encode used:  (photo) and .
  uploadToR2 runs its "blank photo" check on  (words say "shows you"), and it hides the 403 reason, so
   from an upload cannot be told apart yet (uploadToR2.ts is not in the brief's file list).
- "Message us on WhatsApp" inside a red line is a real link (no words point at a button that is not on the screen).
- org_live fires once per set-up when success is first seen on the phone (also when that first sight is a replay).
- Unknown/too-long upload problems (wrong type, unreadable file) show the drawn "did not upload" line.
- No Sentry SDK exists: reports go through  as .
-  runs for every visitor of the page (only needed on the venue step): could be narrowed.

## Not verified
The live upload and the live set-up call were not run. No browser walk. No door tests. Nothing in "Left" above.

## PR body (paste over the bot's placeholder)

## Organiser front door, site job 1: the door and the set-up (behind a switch, off) - PARTIAL slice

Brief: `docs/briefs/organiser-doors-build.md` on branch `brief/organiser-doors-build` (Brief-version 2) and its contract page. Ticket `dt_946c79ed2c65`. This is a work-in-progress slice pushed at the context gate; **not ready for review or merge**. What is done, left and next: `docs/handover/organiser-doors-build.md`.

### In this slice
- `/add-events` door behind `organiserDoor` (`VITE_ENABLE_ORGANISER_DOOR`, off; expiry 2027-01-08). Off: `/add-events` opens `/start-organiser`. On: `/add-events` is the door and `/start-organiser` and `/account/new` open it.
- `src/modules/organiser/doors/`: `DoorPage.tsx`, `screens.tsx` (12 screens from the approved prototype), `look.css` (every rule under `.org-door`), `doorModel.ts` (answers, checks, payload, ONE refusal table, storage), `doorApi.ts` (the calls and the uploads).
- `VenueAddSheet`: off-by-default hold mode (`hold` prop). `EmailCodeProof`: off-by-default `alreadySent` option (extra file, needed so a reload on the code step shows the code box without sending a second code).
- Nine `org_*` funnel steps, fixture re-pinned from production; the count pin in `trackAuthStep.contract.test.ts` moved from 11 to 20 with the list (the brief's item 11 changes that list).
- The approved prototype folder `prototype/organiser-doors/` rides along unchanged.

### Coverage count
Done sentences this job owns (2, 3, 4, 5, 9, 10): code written for all six, **0 of 6 proven by tests or a walk yet**. S1-S19 and the failure list: none tested yet in this slice.

### Words not in the mockup
- "Add a name." / "Choose your town from the list." / "Add your flyer to continue." / "Type the price as a number, like 8 or 8.50." / "That place is outside the UK. Message us on WhatsApp." / "Is it one of these?" / "No, add mine" / "That is the limit for today. Try again tomorrow, or message us on WhatsApp." / "New pages are closed right now. Message us on WhatsApp." / "You signed in with a second email. Sign in with your main email, then try again." (all from the brief)
- "Enter a valid email, like name@example.com." (the sign-in page's existing words), "Uploading..." (inside the picture box while an upload runs), "Link copied" (on the Share button where the phone has no share sheet), "Loading" (screen-reader only).

## Verified on real data
- Shapes surveyed: production, read-only SELECT only: `organiser_setup_v1(uuid, jsonb)`, `organiser_setup_venue_check_v1(text, text, float8, float8)` and `search_cities_any_v1(text, integer)` exist with the contract's signatures; the live set-up function carries every refusal reason and detail on the contract page; `auth_funnel_daily_step_chk` lists the nine `org_*` steps (fixture pinned from it); the phone checks mirror the live rules for times, ticket link, price, photo link and date.
- Checks run: `npx tsc --noEmit -p .` on the slice head: 0 errors; vitest: catchallClientPaths, eventRootForward, accountRouting, trackAuthStep contract, venueAdd (116) and venueAdd.flag, all green.
- NOT verified: the live upload and the live set-up call were not run by me. No door tests exist yet. The upload bucket names are not confirmed against the upload function. The emailed-link path does not yet land on the door (the callback sends a new account to the dancer questions or the finish-profile hop first). The full CI job list was not run locally.

## Phone QA
- Sizes checked: none yet in this slice (the 390x844 and 320 walk is the next worker's first job after the tests).
- Walked: no screen has been walked yet in this PARTIAL slice; the walk of all 12 screens is listed as a next step in the handover.
- Not verified: all 12 screens at 390x844 and at 320 wide; the add-venue sheet in hold mode; the date and time pickers on a real phone.

### Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Add your events | email step (signed out) or name step (signed in) | prototype |
| Message us on WhatsApp | WhatsApp get-listed link in a new tab, then the hand-off screen | prototype |
| Already have a page? Sign in | email step, then name step or organiser home | prototype |
| Email me a code | code step (one code per email) | prototype |
| Next (six steps) | the next step, after the phone's own check | prototype |
| + Add a venue | add-venue sheet in hold mode | prototype |
| Make my page live | ONE `organiser_setup_v1` call, then "You're live" | prototype |
| Change the name | name step | prototype |
| Share / See my page / Go to my home | share sheet or copy / `/organisers/<slug>` / the "later" screen | prototype |
| Later rows | P3 you-page, add a helper, finish-profile, get-paid (ticketing on only) | prototype |

Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCCxBM5fkF3TgLn5Kt
