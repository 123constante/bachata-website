# Handover: courses release 2, web job 2a (lists say "Course")

Code is pushed on `claude/courses-r2-words` at bc0b11ff4. **No pull request is open**: the worker could not open one (GitHub GraphQL is refused and the task forbids `gh api`). Open it from this branch into `main` with the text below.

Title: feat(courses): course rows say Course on the main lists

tsc run on bc0b11ff4: 0 errors in branch files.

Left: open the PR, read its checks, phone check on the preview. Job 2b (the other surfaces) is separate.

---

## Summary
Course rows on the main lists now say they are a course: "Course &middot; starts Tue 5 Jan" or "Course &middot; class 3 of 6", with a second line (pattern, or whether you can still join). Every other row is unchanged. Courses release 2, web job 2a.

Surfaces: Classes page, "Courses starting soon", Parties and London guide lists, Tonight, home and city-home rows, home tonight cards, map pin card (first line only). One mapping: `src/lib/courseRowLabel.ts`. No feature switch; undo is a revert. The branch also carries the frozen mockup under `prototype/`.

Small choices to check: a "Join by" date already in the past shows no second line; the stacked multi-event pin popup is unchanged (not in the mockup).

## Verified on real data
- Shapes surveyed: read-only counts on London map rows for the next 90 days: 328 other rows and 3 course rows (weekly; join state drop_in or missing; extra classes, one with no class number). "Courses starting soon" currently returns an empty list.
- Checks run: table tests of every line and of missing or odd values; surface tests (course, weekly class, party, class then party); tsc; production build. Unit tests: 5 contract or integrity files fail here with the same count on main. Lint chain: the failing links and check:images findings match main.
- NOT verified: a real not-started or running course with a join state (none live today); check:bundle-budget does not run here (it cannot read vite.config.ts, which this PR does not touch).

## Phone QA
- Sizes checked: 390x844 and 320 wide, local dev server with made-up data from a stand-in server.
- Walked: Classes, "Courses starting soon", Tonight, /learn-bachata-london, home and city rows. No sideways spill.
- Not verified: map pin card and home tonight cards in a browser (unit tests only); side-by-side style measurement against the mockup spec files; a real phone; the Vercel preview.

Preview: the Vercel comment on the pull request links it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

