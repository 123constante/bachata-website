# PR body for #3874 (courses, web job 3)

The session could not edit the PR description (plain git only), so it is here. Paste it over the placeholder.

---

The page dancers see for a course. Every other event keeps its words. No database change, no switch; undo is reverting this PR.

## Verified on real data
- Shapes surveyed: read-only counts of non-template courses by status, booking rule, payment methods, link, organiser count, contact slot and typed course price. Most are ended or archived; no typed course price was found. One live course is book-first, door only, no link, with a website on the page.
- Checks run (full unit suite run before the last two commits; event-page tests, typecheck and build rerun after them): tsc and typecheck 0 errors; unit 47,620 passed, 17 failed in 5 files (the same 17 fail on main: DB contract tests with no database here, and an integrity self-test); knip, dancer-area isolation, mojibake, integrity and build pass; mockup walk 402 checks, 0 failed, on this code with the mockup line swaps turned off; markup of 7 weekly, one-off and festival cases identical to main once animation styles are masked.
- NOT verified: nothing on a signed-in account or a real phone; the live course was not opened; the organiser's refused-ticket message was checked by unit test only.

## Phone QA
- Sizes checked: 390x844
- Walked: the mockup walk cases at 390x844 and 320x640, no sideways spill; pictures below (frozen mockup left, this branch right in each pair).
- Not verified: a real phone; before/after pictures of weekly, one-day and festival pages (compared as markup instead).

![filled](shots/courses-make-web-3/pair-filled.jpg)
![raffle](shots/courses-make-web-3/pair-raffle.jpg)
![cancelled](shots/courses-make-web-3/pair-cancelled.jpg)
![finished](shots/courses-make-web-3/pair-finished.jpg)
![no link](shots/courses-make-web-3/pair-no-link.jpg)

## Differences from the mockup lines
- "How to pay" leaves out "Ticket link"; "Free" stands alone; "Pay at the door" is left out on a night with no door, and on a course with no link and no booking rule set (existing tests say such a page never says "at the door"). Where the organiser set "book first", it shows, as in the mockup.
- A second session pushed to this branch during the run (efa0c68, door shown on every book-first course). On its own it failed 2 existing tests; the commit after it narrows the rule so its test and the old ones both pass.
- "This course is cancelled" needs at least one class in the list.
- One type line in CourseCard.tsx (not in the brief's file list).
- As in the mockup, the raffle entry sheet on a course still says "Your entry covers every other event too."

## Checks by job
| Job | Here | Note |
|---|---|---|
| typecheck | pass | |
| unit tests | 17 fail | same on main |
| knip | pass | |
| integrity / mojibake | pass | |
| images (AUDIT_STRICT=1) | fail | 23 tags missing "loading", none in changed files |
| lint chain | 7 of 40 links fail | the same 7 fail on main |
| build | pass | |
| e2e hydration and ended-page layout | pass | |
| e2e raffle walks | 9 fail | same 9 specs fail on main |

## Taps
| Button | Destination | prototype/OLD |
|---|---|---|
| Ask the organiser to book | organiser card on the same page, focus on its first link | prototype |
| BOOK WITH THE ORGANISER / BOOK ONE CLASS | the organiser's booking link | prototype |
| Enter the raffle | raffle entry sheet, names class 1's date | prototype |
| I'm going | today's sign-in or save | prototype |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCqTPDEvwCCwwfSdbV
