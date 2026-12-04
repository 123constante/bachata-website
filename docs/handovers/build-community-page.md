# Handover: build-community-page (dt_be53fded1610)

Branch `claude/build-community-page`. Brief: `docs/briefs/build-community-page.md` on `brief/build-community-page` (sha 372ace2).

**Nothing in the prototype is left unbuilt.** The PR is NOT open yet: this worker may not run `gh` (the `gh pr` porcelain is refused and the task rules forbid `gh api`). **Needs owner/orchestrator:** open the PR "feat(community): Meet the Community page, flag communityPage OFF" from this branch and paste the body below. The body already passes `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs` (both exit 0).

## Done
- Flag `communityPage` (`VITE_ENABLE_COMMUNITY_PAGE`, default OFF) in `src/lib/featureFlags.ts`.
- `src/pages/Dancers.tsx`: the old body is renamed `DancersLegacy`, unchanged. `Dancers` is a thin switch between the two.
- `src/modules/community-page/` contains `CommunityPage.tsx`, `communityModel.ts`, `community.css` (the mockup's values verbatim) and `__tests__/communityPage.test.tsx` (28 tests).

tsc run on HEAD: 0 errors in branch files (`tsc -p tsconfig.app.json`; 52 in total, baseline 106).

## Left / next steps
1. Open the PR (above).
2. Orchestrator walk at 390x844 on the Dell with the flag on, including real photos (the proxy blocked the media host here).
3. To turn the page on: set `VITE_ENABLE_COMMUNITY_PAGE=true` in Vercel.
4. Admin-repo follow-up (optional): the organiser branch of `get_all_profiles_v1` reads `entities`, which has no organiser rows now. This page works around it by reusing the /organisers read.

---

# feat(community): Meet the Community page, flag communityPage OFF

Brief: `docs/briefs/build-community-page.md` (sha 372ace2), locked mockup `docs/design/community-locked-mockup.html.md` on `brief/build-community-page`.

With `VITE_ENABLE_COMMUNITY_PAGE` unset (default), `/dancers` is unchanged: `Dancers` is now a thin switch over the untouched `DancersLegacy` body. With it set to `true`, `/dancers` renders `CommunityPage`: the hero (kicker, "Meet the Community", Create a Profile, Book a Photoshoot), the strip of directory cards (Teachers in gold and first, then DJs, then Organisers), and one mixed grid with four columns.

## What to know
- **Data gap, closed without an RPC change:** on prod, `get_all_profiles_v1` returns **zero organiser rows** (its organiser branch reads `entities WHERE type='organiser'`, and no such rows exist now; organisers live in `organiser_profiles`). Organiser rows and the Organisers card therefore use the /organisers directory's own read (`fetchDirectoryOrganisers`, same queryKey `entities-organisers`), and only while that directory is open.
- **API cap:** an anon REST call returned all 362 rows with no cap (content-range 0-361/362). The client still pages in 1000-row `.range()` steps with a role filter, so a cap could never cut off a whole role. Card counts are the loaded rows. Prod at 390x844: Teachers 89, DJs 42, Organisers 51, with 286 grid cells. The mockup's 32 / 27 / 53 were snapshot numbers.
- Rules kept from today's /dancers: a dancer row needs a photo (Dancers.tsx:74-76), inactive rows are hidden, and a nameless row is dropped (38 teacher and 39 dancer rows on prod have a blank name).
- A teacher links to `/teachers/:id` while `teacherDetail` is on, and to `/dancers/:id` otherwise (the same dancer_profiles id). `emitProfileView` fires with the type of the page opened, context `listing:community`.
- One cell per role row, as the brief asks. A person with three roles shows three cells, keyed `role:id`. Within each role, people with photos come first, then by name A to Z, then by id.
- `community.css` is a sixth file, beyond the brief's five: the mockup's CSS values are copied verbatim with a `cm-` scope, and every animation sits inside `prefers-reduced-motion: no-preference`.
- The swipe nudge happens once per browser session (sessionStorage, wrapped in try/catch). A touch or pointer-down cancels it, and it never runs under reduced motion.

## INVENTORY
Sources: (a) mockup `docs/design/community-locked-mockup.html.md` on brief branch; (b) `src/pages/Dancers.tsx`; (c) `get_all_profiles_v1` (prod SQL read 2026-12-04; there is NO AllProfiles page or `useAllProfiles` hook on main: GAP, built in `communityModel.ts`); (d) `src/lib/organiserDirectoryList.ts`.

| # | Field / state / option | Source (file:line) | Mark | Built as |
|---|---|---|---|---|
| 1 | Kicker "Bachata Calendar" | mockup `.kicker` | NEW | `.cm-kicker` |
| 2 | Title "Meet the Community" | mockup `h1` | NEW | `h1.cm-h1` |
| 3 | Create a Profile (gold) | mockup `.btn-gold`; Dancers.tsx:140 | KEEP href | `HOME_ANNOUNCE_HREF` |
| 4 | Book a Photoshoot (outline + camera) | mockup `.btn-line`; Dancers.tsx:154 | KEEP href | `MEDIA_BOOKING_HREF` |
| 5 | Jump link, filters, count row, footer pills, toast | mockup `.jump/.filters/.more/.toast` (unused in markup) | NOT BUILT by brief ("nothing below the grid") | - |
| 6 | Strip: Teachers card (gold, first) | mockup `.fc.t` | NEW | gate `flags.teachersDirectory` via `peopleChipRows` |
| 7 | Strip: DJs card | mockup `.fc` | NEW | always open (`peopleChipRows`) |
| 8 | Strip: Organisers card | mockup `.fc` | NEW | gate `flags.organisersDirectory` |
| 9 | Card faces (4, 34px, -9px) | mockup `.fx .ph` | NEW | first 4 loaded rows of role with photo |
| 10 | Card description + count | mockup `.fc p` | NEW | count = loaded rows of that role |
| 11 | "Open directory" button | mockup `.fbtn` | NEW | whole card is the link |
| 12 | Dots follow scroll | mockup script 2 | NEW | `onScroll` |
| 13 | One-time swipe nudge, cancels on touch | mockup script 2 | NEW | once per session, none under reduced motion |
| 14 | Glow / shine / slide-in / face pop | mockup `@media no-preference` | NEW | `community.css` |
| 15 | Grid 4 cols, round photo 68px | mockup `.grid/.ph` | NEW | |
| 16 | Name (2 lines clip) | mockup `.nm`; RPC `display_name` | KEEP | |
| 17 | Role text | mockup `.rl`; RPC `role` | KEEP | one cell per role row |
| 18 | City text | mockup `.ct`; RPC `city_name` | KEEP | shown when present |
| 19 | No-photo initial | mockup `card()` | NEW | gold initial; img onError falls back |
| 20 | Dancer rows need a photo | Dancers.tsx:74-76 | KEEP | model filter |
| 21 | Hide inactive | Dancers.tsx:73; RPC `is_active` | KEEP | model filter |
| 22 | Nameless rows dropped | RPC: 38 teacher / 39 dancer rows blank | NEW | model filter |
| 23 | Roles kept: dancer, dj, teacher, organiser | brief | KEEP | vendor/videographer dropped |
| 24 | Organiser rows | RPC returns ZERO organisers (reads `entities`, no organiser rows on prod) | GAP | read via `fetchDirectoryOrganisers` (same queryKey as /organisers), only while that directory is open |
| 25 | Tap person -> profile | Dancers.tsx:220 `dancerHref`; badges.ts:91 `hrefForRole` | KEEP | teacher falls back to dancer page while teacher pages closed |
| 26 | emitProfileView on tap | Dancers.tsx:221 | KEEP | context `listing:community` |
| 27 | SEO | Dancers.tsx:48 | KEEP | unchanged |
| 28 | City (URL / stored) for SEO | Dancers.tsx:45-47 | KEEP | |
| 29 | Breadcrumbs | rule breadcrumbs.md | KEEP | `buildBreadcrumbs('dancers')` |
| 30 | PeopleChips row | Dancers.tsx:132 | DROPPED on new page (the strip replaces it; mockup has none) | |
| 31 | Nationality flag, badges read, EmptyCityNote | Dancers.tsx:26,55,173 | DROPPED (not in mockup) | |
| 32 | Loading | brief | NEW | grey circle skeleton |
| 33 | Read failed | brief | NEW | one line + Retry, strip hidden |
| 34 | Empty | brief | NEW | one line + Create a Profile |
| 35 | Over cap | brief | NEW | pages of 1000 via `.range`; prod = 362 rows, no cap hit |
| 36 | Duplicate person in 2 roles | brief | NEW | key = role + id |
| 37 | Flag OFF | brief | KEEP | `DancersLegacy` unchanged |

Coverage: 33 of 33 buildable rows built (rows 5, 30, 31 are deliberate non-builds per brief/mockup; row 24 GAP closed with an existing read).

(main already has an unrelated root `INVENTORY.md`, so this one is pasted here and never committed.)

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Create a Profile (hero) | `HOME_ANNOUNCE_HREF` `/auth?mode=signup&userType=dancer` | prototype (same destination as today's hero) |
| Book a Photoshoot | `MEDIA_BOOKING_HREF` `/videographers` | prototype (same destination as today's hero) |
| Teachers card | `/teachers` | prototype |
| DJs card | `/djs` | prototype |
| Organisers card | `/organisers` | prototype |
| Grid cell, dancer | `/dancers/:id` | prototype |
| Grid cell, DJ | `/djs/:id` | prototype |
| Grid cell, teacher | `/teachers/:id` (`/dancers/:id` while teacher pages are closed) | prototype |
| Grid cell, organiser | `/organisers/:slug` | prototype |
| Retry (read failed) | reads again in place | prototype |
| Create a Profile (empty) | `HOME_ANNOUNCE_HREF` | prototype |

The directory and profile pages are existing pages. The mockup marks them only as "Goes to: ... page".

## Verified on real data
- Shapes surveyed: read-only SELECT on prod `stsdtacfauprzrdebmzg` (2026-12-04) of `get_all_profiles_v1` grouped by role, plus an anon REST read of the same RPC. Anon sees 362 rows: dancer 190 (126 with a photo, 151 with a name), teacher 127 (87 with a photo, 89 with a name), dj 43, videographer 2, organiser **0**. 139 profile ids appear in more than one role. The longest name is 23 characters. Nothing is inactive. The organiser directory read returns 51 rows.
- Checks run: `npx vitest run` on the new `communityPage.test.tsx` (28 tests: the keep-list, links, order, strip gates, and every situation in the brief) plus the existing Dancers page tests `w1PeopleListsPage`, `w2aWallPages` and `bristolPolish.matrix` (94/94 pass). `tsc -p tsconfig.app.json`: 0 errors in branch files (52 in total, baseline 106). `npm run check:mojibake` is clean. `npm run lint` has 4 red links (`check:onboarding-write-doors`, `check:no-social-word`, `lint:architecture`, `check:rpc-typing`). All four are already red on main and name only organiser, classes and seo files, none in this PR. eslint on the touched files: 1 error, the existing `catch (error: any)` in the legacy Dancers body (it was line 87 on main), which this PR does not change.
- NOT verified: real profile photos (this sandbox's proxy blocks media.bachatacalendar.co.uk, so every face showed its initial fallback); CI checks on the PR; the owner's phone test; `npm run pre-ship` did not finish: it hit the 600s limit during the full unit suite. Before that, it printed only the four lint links that are already red on main. `/code-review` was not run (this change has no saves, RPC, money or routing change, so it is outside the risky classes).

## Phone QA
- Sizes checked: 390x844 (Playwright, isMobile, local Vite dev build with the flag on, prod anon data), with reduced motion both on and off.
- Walked: /dancers loads the grid (286 cells); the strip is a fixed 174px; at 390 the third card peeks; there is no sideways page scroll; dots follow a strip swipe; tapping a cell opens that person's profile page; the root font is 13.57px and every size is in px.
- Not verified: real iPhone or Android; real photos (blocked by the proxy); the Vercel preview with the flag on (the flag is OFF in preview env); the orchestrator's walk on the Dell.

Preview: Vercel builds a preview for branch `claude/build-community-page`. Its URL is not readable from this session (no gh/Vercel access), and the flag is OFF there, so the preview shows today's /dancers.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCmqbgC9UiTpQWYBn7
