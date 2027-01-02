<!-- The body for PR #4045. The worker may not call the GitHub API, so it is kept here to paste. -->
# One link per person: the screens

One private link hands over a person's teacher page plus organiser pages. Brief: `docs/briefs/one-link-web.md` (branch brief/one-link-web). Inventory: `docs/design/one-link/INVENTORY.md`, 26 of 28 drawn cases here; the other 2 are the owner emails, sent by the admin repo.

- **Owner list** (`/admin/teachers-unclaimed`): ticked suggested pages, team-list pages unticked and labelled, Add a page, pages with no owner, share or copy, New link starts from the live link's pages, 4 pages at most.
- **Link page** (`/claim/person/:token`, no switch): This is me, email code, They're yours now, then the existing teacher questions and the existing organiser "things left" list, then their area.
- **Undo** (`/teacher-claim/undo/:id?link=1`): every page named; a page selling tickets is kept and named.

## Files outside the brief's list
- `src/lib/auth-otp-routing.ts`: a sign-up from this link skips "Already listed?" and the finish-profile hop, as the teacher link does.
- `src/lib/profileCompletion.ts`: no "finish your profile" banner on this link (it pushed the button off the screen).
- `src/components/AppChrome.tsx`: the undo page with `?link=1` keeps the site header and footer, as drawn.
- `src/components/catchallClientPaths.ts`: the new address (a direct load would be a 404).
- `src/modules/teacher-claim/ClaimAnyonePage.tsx`: its "Check your email" step is exported and takes the address to return to.
- `src/lib/scrubPathSecrets.ts` and `src/lib/clientErrorReporter.ts`: the link token is kept out of error reports.
- `src/modules/setup-profile/`: not touched.

## Different from the brief or the drawing
- The database calls every person's own page "teacher", also for a DJ or a dancer (17 of 87 linkable people on production). Before the claim the link page therefore says "Teacher page" for them. After the claim it says "DJ page" or "Dancer page" and asks no teacher questions.
- With two or more unfinished organiser pages, "Finish my profile" opens the first. The next one is reached from the organiser home, which already shows what is left. On production 1 of 32 free pages has no logo and 2 have no kind.
- Unticking the person's own page and sending only organiser pages does not stop an older link that held their own page (that is how the live function works).
- People waiting still sits behind the existing switches VITE_ENABLE_TEACHER_ADMIN_CLAIM and VITE_ENABLE_CLAIM_ANYONE.

## Tests changed
`AdminPeopleWaitingPage.test.tsx` was rewritten for the new screen, case by case, because the one-tap "Copy link" row no longer exists. The five cases that joined a DJ name to a display name are gone with that code: the server now sends one name. `fetchUnclaimedPeople` and its tests are left in place, though no screen uses it now.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2027-01-02. 127 unclaimed people (40 of them on a pair profile, 24 with no city, 0 with no name); roles of the 87 that are not a pair: 70 teachers, 7 DJs, 5 dancers only, 5 with no role. 32 free organiser pages, all live, 1 with no logo, 2 with no kind, no two with the same name, longest name 30 letters. 0 links made so far. The six live functions were read and match the brief.
- Checks run: see "CI steps run" below.
- NOT verified: no real link was made, claimed or undone against the live database (read-only access; every answer in the walk was faked in the live functions' shapes). The real email code, the real WhatsApp share sheet, a real iPhone or Android phone, the owner email's link, and the walk through the teacher questions and organiser list after "Finish my profile" were not done. PR checks and the preview were not read.

## Phone QA
- Sizes checked: 390x844, 320x640 and 1280x800, in Chromium on the running app. Nothing spills sideways at any of them.
- Walked: link signed out, its email step, signed in, 4 pages with long names, organiser page only, after the claim, one page taken, dead link, used link, no signal; People waiting, a row open, Add a page, 5 suggested pages, no load; Undo and partly undone.
- Not verified: a real phone, and web fonts (blocked in the test browser).

## Build rules
1. Saves, busy lock, late reply: PersonLinkPage.test "two taps claim once", "an answer that lands after the person left moves nobody"; AdminPeopleWaitingPage.test "busy is per row"; UndoClaimPage.test "undoes once for two taps".
2. Delete or copy, related tables: n/a, no database change.
3. Loading, error, offline have a way out: PersonLinkPage.test "no signal on opening", "no signal on the claim"; AdminPeopleWaitingPage.test "loaderr", "no signal on opening a row"; UndoClaimPage.test "link: no signal on the read and on the undo".
4. Empty, null, past, over 100 rows: AdminPeopleWaitingPage.test "empty", "no name", "list: header is the total"; the server sends 200 people at most and the list says so.
5. Callers of changed functions: waysIn.matrix.test "no caller skips this table"; AuthTeacherClaimSignup.test "one link per person counts too"; profileCompletion.matrix.test "hidden on one link per person".
6. Typed input survives: AdminPeopleWaitingPage.test "ticks and added pages survive a reload", "rowerr ... ticks kept", "search ... kept over a reload".
7. New guard goes red: n/a, no new guard.

## CI steps run
Run on this branch, compared with a clean copy of main where red:
- Green: typecheck (`npx tsc --noEmit -p .`), knip, dancer-area isolation, mojibake, integrity, legacy tables, legacy program RPCs, image widths, build, chunk cycles.
- `npm run test:unit`, in 4 parts at once: 50,741 tests, 28 failed. One was this branch's (the link token in error reports) and is fixed. 12 need the live database key. 5 in `integrityCouldNotRun` and the ones in `ticketList.routes` also fail on main. The other 8 failed only while the 4 parts shared the machine, and passed when run again.
- Red on main too: `lint:architecture` (53, same count), `check:images` strict (this branch adds none), `check:rpc-typing` (same entries).
- Red here, NOT compared with main: `check:bundle-budget` (it cannot read `resolve.alias` in vite.config.ts, which this branch does not change) and `check:lazy-route-css` (53 stylesheets, one of them this branch's `ClaimScreens.css`).
- Could not measure: `check:first-load-requests` (no index.html in a local build).
- Not run: e2e smoke and P3 specs, the self-tests of the guards, workflow lint (no workflow changed), Lighthouse.

## Preview
The worker cannot read GitHub or Vercel from here: take the URL from the Vercel check on this PR.
