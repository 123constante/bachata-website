# Person page template -- ARC + CONTRACT (binding for every worker)

Workers cannot see the chat that made this. THIS FILE is the spec. If older docs, plans,
code comments or the people-arc "worlds" disagree, this file wins.

Approved pictures: canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page
template": boards Main, J-teacher/J-dj/J-dancer, A-teacher/A-dancer, K-teacher/K-dancer,
Team-e). Look source: https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd board M1-list.

## Why

Today one person has up to three public pages (teacher, DJ, dancer), each with its own look,
its own data reads and its own "About". A visitor cannot tell it is one person; the person
edits their About in different places; facts disagree between pages. The goal measure is
tickets: every role page must lead to the person's next event (class, gig, team night).

## Owner decisions (clicks, 2026-11-30 .. 2026-12-01; binding)

1. ONE template for teacher, DJ and dancer: TOP (same on every tab) + ROLE CARD (the only part
   that changes) + ABOUT (same on every tab). Role card comes BEFORE About.
2. Look = M1: Midnight: navy ground #0B1426, navy cards #13203A, amber accent #FFA600 (accentText #FFB84D), big centred round photo + name. Same
   colours on every tab (NOT the people-arc "worlds" per-role colours).
3. Role TABS, not a hub. Tabs are real links: each role keeps its own URL and its own title/meta
   (`/teachers/<slug>`, `/djs/<slug>`, `/dancers/<slug>`). Hub dropped later (S5).
4. Tab order always Teacher, DJ, Dancer, Team. Current tab filled amber. One tab only = no tab row.
5. Team TAB for everyone on an organiser team: it is a link to that organiser page (leaves the
   person). Several teams = one Team tab to the first (rule below); no team = no tab.
6. Empty role (role held, card has no facts): SHOW the tab; the card shows one short note saying
   what is missing, never a blank box. No "Edit" copy for visitors.
7. About me = ONE text (`dancer_profiles.bio`), edited once, shown on every tab. Admin
   Description is NOT shown anywhere public (S4 copies it into bio where bio is empty).
8. Email and phone stay PRIVATE. Never rendered.
9. Teacher page stays OFF in prod until the owner's OK tap (risky label: new flow + SEO).

## The template (390 px phone; also 320 px; wide screens = same column, max-width 480 px, centred)

```
Back row (44 px)                         <- backRule.ts, unchanged
TOP     photo 104 px round, 3 px navy ring (initials on amber if no photo)
        name (h1, Space Grotesk 22/28)
        flag chip + city (12 px)
TABS    grid, equal columns, 44 px tall, 6 px gap  (hidden when only 1 tab)
ROLE    navy header bar: role name left, one headline fact right (e.g. "17 years teaching")
CARD    navy body: label/value rows, chips, next-events list (max 3) with date tile
ABOUT   navy card: About text (clamp 6 lines + "More"), From, Languages, Instagram, Website
```

### Tokens (exact; one file `src/modules/person-page/template/tokens.ts`; no other hex anywhere)

| Token | Value | Use |
|---|---|---|
| ground | `#0B1426` | page background below site header |
| card | `#13203A`, border `#22314F`, radius 10 | cards |
| rowLine | `#1D2B47` | divider between rows, skeleton bars |
| ink | `#F1F4FA` | text |
| muted | `#8F9BB5` | labels (10.5 px, uppercase, 0.06em, 600), notes |
| sub | `#BAC4D8` | city line |
| accent | `#FFA600` | tab border, filled tab, photo placeholder, focus ring |
| onAccent | `#0B1426` | text on accent |
| accentText | `#FFB84D` | Back, unselected tab text, link values, More toggle |
| cardHead | bg `#1A2846`, ink `#FFB84D`, line `#22314F`, small `#BAC4D8` | role card header |
| chip | bg `#22314F`, ink `#FFD08A`, radius 999, 12 px 600 | styles, date tile |
| flag chip | border `#BAC4D8`, radius 4, 10.5 px 700 | country code |
| fonts | body Inter 13/1.45; headings Space Grotesk 600/700 | |

All tap targets 44 px in explicit px (phone html font-size is ~13.5 px; never rem for size).
Contrast: every pair above is >= 4.5:1 (worker measures and lists them in the PR).

## DATA CONTRACT

One pure function builds everything the screen shows:
`personTemplateModel(input) -> { top, tabs, roleCard, about }` in
`src/modules/person-page/template/model.ts`. Views only render its output. No view reads
Supabase, formats a date or decides visibility itself.

### Sources (one source per fact; checked against prod function bodies 2026-12-01)

| Fact | Source | Notes |
|---|---|---|
| name | `resolvePublicName` on the role RPC row | null = noindex (existing rule) |
| photo | `personCardPhoto` + `usePhotoFallback` | no photo = initials on accent |
| city | role RPC `city` / dancer `cities.name` | hide line if empty |
| flag | `nationality_code` via `normaliseNationalityCode` | hide chip if empty |
| About me | `dancer_profiles.bio` (teacher RPC `bio`, dancer `get_public_dancer_extras_v1.bio`) | NEVER `get_public_dj_v1.bio` -- that field is `dp.description` (admin Description). On the DJ tab read About from the extras RPC. |
| Languages | `dancer_profiles.languages` (teacher RPC `languages`, extras `languages`) | stored mixed: codes (`es`) and names (`Spanish`). One normaliser maps codes to English names, dedupes, keeps order. |
| From | nationality name from code | |
| Instagram | role row instagram | show `@handle`; link `PUBLIC_LINK_REL` |
| Website | role row website | HIDE when it is the same URL as Instagram |
| Tabs | `get_public_person_roles_v1` + `roleTagsFor(..., {teacherPagesOpen})` | teacher tab only when teacher page is open |
| Team tab | `get_public_person_organisers_v1` | first organiser by the RPC's own order; href = organiser page |
| Teacher card | teacher RPC: `teaching_styles`, levels, `years_teaching` + `useProfileProgramAppearances('teacher', id)` | next classes = upcoming, not cancelled, max 3, London date rule (`londonDate.ts`) |
| DJ card | `get_public_dj_v1`: DJ name, genres + appearances('dj') | `row.dj_name`, `row.genres`, `classes` (gigs from `useProfileProgramAppearances('dj')`); same next-3 rule as the teacher card |
| Dancer card | dancer row + extras: years, styles, songs, achievements, partner block | `dancer.{yearsDancing, danceRole, styles, songs, achievements, partner}` (mapping in the `PersonTemplateInput.dancer` doc comment) |

### Display rules (pure, table-tested)

- Hide any About/role row whose value is empty. Card with zero rows = the empty note (decision 6).
- Dates: full weekday names ("Thursday 3 December"), London time zone.
- Years: "17 years teaching"; never "0 years"; null hidden.
- Lists of chips wrap; no "+N" truncation on the role card.
- About clamp 6 lines with a "More" button (44 px), text never cut mid-word without the button.
- JSX uses HTML entities (`&middot;`, `&rsquo;`), never raw Unicode punctuation.

### What S1 must NOT change

No migration, no RPC, no save path, no admin screen. Read-only. The people-arc worlds,
hub and old pages keep working exactly as before with the new switch OFF.

## Switches

- NEW `VITE_ENABLE_PERSON_TEMPLATE` -> `flags.personTemplate` (`src/lib/featureFlags.ts`).
  OFF = every role page exactly as today. ON = role pages render the template instead of the
  old page / world. Precedence when ON: template wins over `personWorlds` and `personHub`.
- `VITE_ENABLE_TEACHER_DETAIL` (existing) still opens `/teachers/<slug>` at all.
- Owner preview: both ON on an owner-day preview deploy only. Prod: both stay OFF until the
  owner's OK tap (`flip-flag --owner-ok`).

## SEO / sharing (S1)

- `/teachers/<slug>` meta comes from `app/routes/teachers.tsx` `meta()` (`buildSeoForRoute
  ("teacher.detail")`, already built). When `VITE_ENABLE_TEACHER_DETAIL === 'true'` at runtime,
  `middleware.ts` must return `next()` for `/teachers/*` so bots get the real page; when OFF
  it keeps today's bot card. Worker proves `process.env.VITE_ENABLE_TEACHER_DETAIL` is readable
  in the Edge runtime on a preview; if not, use a non-VITE twin env var and say so.
- The matcher entry is removed only in S5, after prod has run with the flag ON.

## Situations (every one is a table row in the model test, real prod shapes)

| Situation | Expected |
|---|---|
| Julian (Mr M): teacher role, teacher card EMPTY, DJ gigs, dancer since 2024, team Ritmo Latino, bio empty | tabs Teacher/DJ/Dancer/Team; teacher card = empty note; About hides "About me" row; languages "Spanish, English" |
| Anna Galenda: 17 yrs, 6 styles, 1 class, 4 languages mixed, IG = website | full teacher card; Website row hidden; languages in stored order |
| Kike & Nahir: couple, no upcoming classes, IG + website differ, no team | "No classes coming up" line; no Team tab; both links shown |
| teacher-only person, teacher page OFF | no tabs; page = coming-soon gate (unchanged) |
| one role only | no tab row |
| no photo / no city / no flag | initials; line hidden; chip hidden |
| past and cancelled classes only | none listed; empty-classes line |
| 20+ upcoming classes | max 3 listed |
| slow phone | SSR meta + skeleton the same shape as the page (no layout jump); appearances load after mount |
| RPC error | the existing Missing state; nothing typed by the user exists on this read-only page |
| access | tabs `<nav aria-label>` + `aria-current="page"`; photo alt = name; focus ring visible |

## Slices (max 5 files / 400 lines each; one PR each; switch OFF)

- **S1a** model + tokens + flag: `template/tokens.ts`, `template/model.ts`,
  `template/__tests__/model.test.ts`, `featureFlags.ts` (+ env example). No view.
- **S1b** views + teacher wiring: `template/PersonTemplate.tsx` (top, tabs, About),
  `template/TeacherCard.tsx`, `TeacherProfile.tsx` (branch on `flags.personTemplate`),
  `middleware.ts` (runtime pass-through). Browser walk 390x844 on the preview with Julian,
  Anna, Kike; screenshots in the PR.
- S2 Team tab rule in `roleSwitch.ts`/`roleTabsModel.ts` + table tests.
- S3 DJ card + dancer card on the template (About from extras, never `get_public_dj_v1.bio`), split:
  - **S3-1** model: DJ card + dancer card in `template/model.ts` (pure, no view).
  - **S3-2** DJ view + `src/pages/DJProfile.tsx` wiring. **S3-2a** DjCard, **S3-2b** `/djs/:id` on the template (flag off): DONE.
  - **S3-3** dancer view + `src/pages/DancerProfile.tsx` wiring: DONE (S3-3a DancerRoleCard, S3-3b `/dancers/:id` on the template, flag off).
- S4 admin migration (admin repo): copy `description` -> `bio` where bio empty, idempotent,
  named snapshot first.
- S5 flags ON (owner OK tap), watch ticket clicks 7 days, then `/people/<name>` 301 to first tab
  (`app/routes/people.tsx`) with a redirect test for every role mix incl. teacher-only with
  teacher OFF; remove `/teachers` from the middleware matcher; retire worlds + hub code.

## Done means (each slice)

Every CI job step run locally; `npm run pre-ship` green; table tests on the real shapes above;
"Verified on real data" block in the PR with an honest "Not verified".

## S2 decisions

- **Profile views on tab taps (S1b N8):** no `emitProfileView` on role-tab or Team-tab taps. Each tab is a
  link to a page that already emits its own view on load; emitting on the tap would double count.
- **Bot body (S1b N1):** bots get full og/title/description on `/teachers/*` (checked on the owner-day
  preview 2026-12-01); the SSR body is the loading skeleton. Accepted: share cards read meta only.
- **Instagram / website rule (W1):** the handle always comes from `normalizeInstagramHandle` (a post or reel
  link is never a handle). Website value: not an instagram.com link = Website row as before; an
  instagram.com profile link with `instagram` empty = the Instagram row, no Website row; same handle as
  `instagram` (compared case-blind, not as URLs) = no Website row; a different handle = a second link
  labelled `@<handle>` (row label stays "Website"); a post/reel link = no Website row. Prod
  `dancer_profiles` (archived_at null, 2026-12-01): 60 have a website, 47 are instagram.com links, 40 of
  those with `instagram` empty, 7 with both (6 same handle, 1 different), 0 post/reel links.
- **Also in S2a:** teacher `levels` removed (the RPC has no such field); `about.languages` uses the shared
  `languageLine`; next classes sort by London wall day + time, not the raw string.
