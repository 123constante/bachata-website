# Brief: feat(course-everyone): wiring B, publish, code and after, home button
Brief-version: 2
Branch: claude/course-everyone-wire-b
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Starts only after job A (claude/course-everyone-wire-a) is merged.
Size: 25 files, 2000 lines
Design: https://claude.ai/artifact/5th6h8JJXWztSG7nBpWfbN. Owner said "build this". Frozen: any visible change needs the owner.

## Goal
Publish makes page, venue and course in one go; the person lands on Live and can share, edit and find it again. Home header gets the fifth "Add event" button. All behind `courseEveryone` (off).

## What main lacks
- A caller of `course_everyone_save_v1` -- grep: course_everyone_save_v1

## Files
- src/components/NavV3Bar.tsx
- src/modules/organiser/course/ (new, made by job A)
- prototype/course-everyone/build.mjs

## Read first
- Job A's module src/modules/organiser/course/, prototype/course-everyone/ (FEATURE.md, code-map.md, spec/publish-and-after.md, cases.json, build.mjs for the NavV3Bar change).
- Server contract: repo 123constante/bachata-admin, main, docs/handover/course-everyone-server-pr-body.md (read it: every refusal code of `course_everyone_save_v1` and `course_everyone_details_v1`).

## What to build
1. `onPublish`: signed out goes to email code (typed into the same screen), then page name, town, photo only if no page; two pages pick one; one page goes straight on.
2. `course_everyone_save_v1(p_draft_key, p_draft, p_publish)`. Photo needs a saved series: save, upload, save with `course.default_cover_image_url`, publish. Each step retried alone, never made twice. The phone draft moves to the account once, right after the code.
3. Every refusal gets plain words and keeps the draft: name_taken, page_run_by_someone_else, venue_nearby (the door "same place?" screen; then venue id or confirm_new), not_ready, limit_reached, page_not_live, course_refused and the rest of the contract list.
4. Live and Share. After it: level and teacher through `course_everyone_details_v1` (possible_duplicate asks, then `not_the_listed_teacher`; profile_incomplete and dancer_profile_needed say so and never block the live course).
5. Signed in: Finish later, "Not finished yet", throw away (manager cannot delete drafts); See page, Edit, My events as drawn.
6. NavV3Bar: the fifth "Add event" button exactly as build.mjs draws it, opening the type cards; "Carry on with your course" when a phone draft exists. Keep today's booking behaviour of the bar. Other kinds keep today's screens. Flag off = header exactly as today.
7. Two follow-ups from job A review: (a) own photo unticked, then "Try another", must still offer Put back; (b) scripts walk.mjs measures sheets mid-slide: wait for the animation to end before comparing positions with spec/.

## Do NOT touch
supabase/**, workflows, the admin "for" path, the logo and top-bar layout beyond the one button.

## Six situations (build and test each line; the reviewer ticks each)
- Signed out: nothing on the server until the code is proven.
- No signal: publish fails, draft and answers stay, retry works.
- Reload or Back: reload mid-publish resumes with the same draft_key; Back after Live never re-publishes.
- Second save: double tap or retry makes one page, one venue, one course (`replayed`).
- Account type: new visitor, dancer with no page, one page, two pages, manager, teacher/DJ/vendor account.
- Off or not loaded: flag off = no button, header unchanged; loading state while flags load.

## Can go wrong (test each)
Session ends mid-way; photo upload fails after save; save succeeds and publish refused; wrong account signs in on the code; draft moved twice; taken page name loses the course.

## Done when
Every case in cases.json matches spec/ at 390x844, nothing spills sideways at 320. One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), plus any screen you could not match; tests green; every CI job step that applies run, per-job table in the PR body; last commit subject ends with the [worker-done ...] marker.
