# Admin editor job 2b: one-date card

**Status:** built and pushed on `claude/admin-editor-job2b`. **The PR is NOT open.** `gh pr create` is refused in the cloud session and the ticket forbids `gh api`.
**Next:** open the PR with the text below, add the preview URL, then do the window walk (390x844 and 320 wide).

- tsc (`npm run typecheck`) run on e7a30bf: 0 errors in branch files. Only this file was added after it.
- The `.githooks` files are not executable in the cloud clone, so git ignored them; the gates were run by hand.
- One review round: 7 findings, all handled before the commit.

---

## Summary
Picking one date of a weekly event or a course now shows a card at the top of the page: "Only Fri 11 Dec. Other dates stay the same.", what is booked, the moves allowed, and what differs from usual.

- **Booked numbers**: tickets sold, going and guest list from the workspace dates. If the server sent none, nothing is claimed.
- **Move**: reuses `MoveDateSheet`. With people booked, the count and the email line show before anything is sent; only "move anyway" sends `acknowledge_people`. `date_has_people` from the server opens the same question.
- **Copy from a date**: venue, times, classes, teachers, price (the date's own price and night ticket prices), flyer, description and ticket link. All existing commands. A fact the other date does not own goes back to usual here.
- **Back to usual**: one link per line. The line goes only once its save is in and the date has been read again.
- **Cancel, put back, Remove**: the page's existing controls, moved into the card, once each.

No switch, no server action, no database change. The card sits behind the existing `organiserMatchEventPage` flag, like the rest of the page's new look. One-offs and festivals get no card.

## Decisions to check
- **Back to usual sends only the tapped line.** The brief says "`set_override` reset keys null, then `set_time` reset". Sending both from one line would silently undo a changed time when someone taps the Venue line. So a fact line sends `set_override`, the Times line sends `set_time` reset. The existing "Undo your changes here" link on main still puts everything back, and says so only after both of its saves.
- `copyPatches` is not used: it skips facts the source does not own, so the copied date would keep its old venue.
- The card moved the Cancel control from the bottom of the page to the top, as in the drawing.
- **Size**: 5 files as briefed, but about 565 lines against the 450 cap; 270 are tests.

## What copy leaves behind
- Rooms, and people who are not teachers, DJs or dancers: the date writer does not take them.
- Someone on the same class on both dates in different roles keeps the role they have here (the writer takes one change per person).
- The date's own name, photos and "no paying at the door": the sheet does not promise them.
- Night ticket prices are copied but have no change line on the card.

## Verified on real data
- Shapes surveyed: read-only counts on prod. Weekly dates 3403 (own venue 197, description 225, flyer 273, ticket link 81, price 1), course dates 148 (own flyer 1). Dates with changed times, added classes, skipped classes and mixes of these exist, nearly all past. No date owns both price and ticket link, no night ticket prices exist, and no date uses the hidden date-time session.
- Checks run: dateCard.test.tsx, typecheck, knip, mojibake and dancer-area isolation pass. Full unit suite: 46,507 passed, 18 failed in 5 files (4 live-database contract files, integrityCouldNotRun); the same 18 fail on a clean origin/main (5f17f19). Lint chain: 7 of 40 links red, none in a file this PR touches; 6 give the same output on main, and check:wallclock-brand names BachataWeekend.tsx (its main run timed out). `check:p3-refusal-reasons` cannot run, on main either.
- NOT verified: no save was sent to the real server; the price and night-ticket-price copy has almost no real data behind it.

## Phone QA
- Sizes checked: none by the worker; the brief leaves 390x844 and 320 wide to the window walk before merge.
- Walked: nothing in a browser; component tests only.
- Not verified: look, wrapping and tap sizes at 390x844 and 320 wide, and the Cancel control's look inside the card.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCj98ew8fXBJPhcr98
