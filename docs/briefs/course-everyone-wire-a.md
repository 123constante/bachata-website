# Brief: feat(course-everyone): wiring A, start to preview (flyer, link, reading, check, questions, phone draft)
Brief-version: 2
Branch: claude/course-everyone-wire-a
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 30 files, 3000 lines (most of it the moved screen file)
Design: https://claude.ai/artifact/5th6h8JJXWztSG7nBpWfbN. Owner said "build this". Frozen: any visible change needs the owner.

## Goal
A signed-out or signed-in person can go from type card to Preview with real reads, and nothing is lost on reload. Behind the flag `courseEveryone` (off). Nothing links to it yet: job B adds the home button.

## What main lacks
- Route `/add-course` and module `src/modules/organiser/course/` -- grep: add-course

## Files
- prototype/course-everyone/screens.tsx (moves)
- prototype/course-everyone/course.css (moves)
- prototype/course-everyone/main.tsx
- prototype/course-everyone/data.ts
- prototype/course-everyone/build.mjs
- src/components/AnimatedRoutes.tsx
- src/modules/organiser/course/ (new)
- src/modules/organiser/p3/new/useFlyerRead.ts (import only)
- src/modules/organiser/p3/new/linkRead.ts (import only)

## Read first
- prototype/course-everyone/: FEATURE.md, code-map.md, spec/, screens.tsx, main.tsx (screen order and rules), data.ts, cases.json, course.css.
- Server contract: repo 123constante/bachata-admin, main, docs/handover/course-everyone-server-pr-body.md. If you cannot read it: functions are `event-flyer-read`, `event-smart-import`, `course_everyone_state_v1()`; new refusal codes `email_not_verified`, `daily_limit` (`limit`: good_reads|tries|connection, `resets_at`), `busy`, `pot_empty`, `switched_off`, `not_organiser`; link for a person with no page is `event_link` only.

## What to build
1. MOVE prototype/course-everyone/screens.tsx and course.css into the module with `git mv` (prototype imports them from there). The screen file only shows things. Small additions allowed; do not rewrite it. Made-up lists it imports from data.ts (venues, people, pages, drafts) become inputs through its props.
2. A host file replaces main.tsx: screen order, Back = one screen, reload keeps the screen. Copy main.tsx rules (a late read fills only empty answers, `failed read` keeps the photo).
3. Phone draft: every answer, the shrunk flyer photo, what the read found and the open screen, kept on the phone before any email step. No owner yet. One `draft_key` (uuid) per draft. Photo too big to keep: shrink, never drop silently.
4. Flyer start: read the QR in the photo on the phone first (jsqr, small adapter). Unsafe or non-https link: not filled. No QR: the booking line stays an orange "Add".
5. Signed out: flyer or link asks email code first (existing EmailCodeProof + ConsentLine), answers and photo survive it, including a code link opened in another tab. Typed start needs no sign-in here.
6. Reading: call the two edge functions. Every refusal code maps to the drawn refused / limit / error states; typing opens with photo and anything found kept. `course_everyone_state_v1` (signed in) decides whether the flyer and link start is offered.
7. Check page, gap questions, per-weekday time boxes, money, booking, late, venue (signed in: get_organiser_venue_options_v1; signed out: get_public_venues_list_v4; a new venue is only typed and kept, never created here), photo, Preview.
8. Publish button on Preview jumps to the first gap; with no gap it hands to one function `onPublish(draft)` that job B fills. Until then it shows the drawn busy-free Preview and does nothing else.
9. Words: flyer and link screens never say "price".

## Do NOT touch
src/components/NavV3Bar.tsx, supabase/**, workflows, the existing create flow under p3/new (import from it, do not change its behaviour).

## Six situations (build and test each line; the reviewer ticks each)
- Signed out: typed path to Preview needs no account and writes nothing on the server.
- No signal: standard error state; typed answers and photo stay.
- Reload or Back: same screen after reload; Back one screen, never empties a field.
- Second save: double tap on a read starts one read.
- Account type: new visitor, dancer with no page, one page, two pages, manager.
- Off or not loaded: flag off = `/add-course` behaves like an unknown route; loading state while flags load.

## Can go wrong (test each)
Lost answers at the email step; photo lost on reload; two reads from one tap; late read overwriting typing; unsafe QR link filled; storage full or blocked.

## Done when
Each case in cases.json up to Preview matches spec/ at 390x844 and nothing spills sideways at 320 (wait for sheet animation before measuring; walk.mjs measures mid-slide). One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), plus any screen you could not match; tests green; every CI job step that applies run, per-job table in the PR body; last commit subject ends with the [worker-done ...] marker.
