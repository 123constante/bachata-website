# ev-b3 D3 fix1: review findings on website#3158

Size: 5 files, 250 lines
Design: owner-approved frozen mockups; exact text and CSS in `docs/briefs/ev-b3-d3-frames.md` on branch brief/ev-b3-d3.

Branch: claude/ev-b3-d3 (head 4a8675f88). Edit only the files already changed in that PR. Flag off must stay unchanged. No new server call or command type. Never run `gh api`.

## Fixes
1. HIGH, `v2/GoLiveBar.tsx` about lines 91-101: the "first date passed" fix moves only the earliest date, but the server checks the earliest SCHEDULED date. Drafts in prod include weekly events with 2 or more past dates: the red notice stays and the organiser loops. After one confirm there must be no past scheduled date left, using existing commands (read how the series start is changed elsewhere and what the server does when a date moves onto an existing weekly date). Filter on `scheduled`. A draft with no scheduled date must not show a disabled row without a reason. A multi-day event keeps its day order. If this cannot be done with existing commands, say exactly why in the PR body instead of half doing it.
2. MEDIUM, `v2/FirstDateSheet.tsx` about lines 36 and 48: the sheet opens already showing the red error because it is pre-filled with the past date. The frame shows no error on open.
3. MEDIUM, match the frames: date sheet title "Date" (not "When"), without the extra label and classes list; repeat warning dates read "Fri 18 Dec" (fix the test too); red notice and "changed" note sit on the page, not inside the sticky bar; after the fix the button is the frame's orange one and the "It is live" note exists; gaps sheet has no close control and "Back to the event" border, weight and radius match; First date sheet button colour, input size, label weight and spacing match.
4. LOW: remove unused `h2.fd-h`; the `.fd-sheet` corner radius must land on the sheet, not the full-screen wrapper.
5. LOW, `v2/GoLiveBar.tsx` about line 118: a disabled gap row must say why.

## Tests
Add: weekly draft with 2+ past dates ends with no past scheduled date (assert exact commands); cancelled past date is ignored; sheet opens with no error. They must fail on 4a8675f88.

## Done when
tsc has 0 errors in your files, knip adds no finding, organiser tests pass. Fill the PR body sections "Verified on real data" and "Phone QA" if `gh` works, else put the text in your report. Commit, push once, `[worker-done <ticket>]` in the last commit subject.
