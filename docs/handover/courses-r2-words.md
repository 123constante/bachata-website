# Handover: courses release 2, web jobs 2a and 2b (lists say "Course")

Code is pushed on `claude/courses-r2-words` at a43a6ba66. PR #3886.

tsc run on a43a6ba66: 0 errors in branch files (0 in all, `npm run typecheck`).

**Left to do**
- Put the text below into the PR body of #3886: this session could not edit it (GitHub GraphQL is refused and the task forbids `gh api`).
- Read the PR checks (not readable from this session), then a phone check on the preview.

Job 2b: 14 app files. Tests are in `src/components/course/__tests__/`. Unit tests, lint and images were run before the last two small fixes (share picture font, next-nights card day); after them typecheck, the course, profile, OG and page tests (119 files), knip, mojibake, integrity and build were run again and pass.

One new lint warning, from job 2a: `src/modules/home-map/EventMap.tsx` exports `popupHtml` (react-refresh rule).

---

## Summary
Course rows now say they are a course: "Course &middot; starts Tue 5 Jan" or "Course &middot; class 3 of 6", with a second line where there is room (pattern, or whether you can still join). Every other row is unchanged. Courses release 2, web jobs 2a and 2b.

Surfaces: Classes page, "Courses starting soon", Parties and London guide lists, Tonight, home and city-home rows, home tonight cards, map pin card, venue list, organiser next nights, teacher list, DJ list, "Don't miss this week" and the organiser's other events on the event page, embed (list and cards), share picture. One mapping: `src/lib/courseRowLabel.ts`. No feature switch; undo is a revert. The branch also carries the frozen mockup under `prototype/`.

Also fixed: the embed event list kept to the screen width on narrow screens (one-column grid with a zero minimum).

Limits to check:
- The share picture draws the line only on the branded card (`OG_BRANDED_CARD_ENABLED`). The whole-flyer and raw-flyer pictures and the no-cover fallback card draw no line.
- `api/embed/_template.ts` is not changed: nothing serves it. The live embed is `app/routes/api.embed.calendar.tsx`.
- A "Join by" date already in the past shows no second line. The stacked multi-event pin popup is unchanged.

## Verified on real data
- Shapes surveyed: read-only production reads of the course facts on the venue, embed and organiser reads (weekly courses; running, finished, extra classes with and without a class number; join state drop_in or missing) and of event_view_p5 on live courses (the shown night is found in the course list). Earlier, on London map rows: 328 other rows and 3 course rows.
- Checks run: table tests of every line and of missing or odd values; surface and parser tests; typecheck 0 errors; production build; knip, dancer-area isolation, mojibake and integrity pass. Unit tests: 48083 passed, 17 failed in 5 contract or integrity files that also fail on main in this container. Lint chain: 7 links red, none names a file changed here. check:images strict red on lines outside this PR.
- NOT verified: a real not-started course, or a running one with a join state other than drop_in (none live); check:bundle-budget does not run here (it cannot read vite.config.ts, which this PR does not touch).

## Phone QA
- Sizes checked: 390x844 and 320 wide, made-up data.
- Walked: Classes, "Courses starting soon", Tonight, /learn-bachata-london, home and city rows (job 2a). Venue list, next-nights card, teacher list, DJ list, event page other-events blocks, embed list and cards (real components, job 2b). Nothing spilled sideways. Share picture rendered and looked at.
- Not verified: the full venue, organiser, teacher, DJ and event pages; map pin card and home tonight cards in a browser (unit tests only); side-by-side style measurement against the mockup spec files; a real phone; the Vercel preview.

Preview: the Vercel comment on this pull request links it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDSjS5gdUq3rzb2kVD
