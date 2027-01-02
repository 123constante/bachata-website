# BRIEF: Tonight page, dark join pop-up with round buttons

Brief-version: 2
Size: 12 files, 700 lines

Owner said "build this" 2027-01-02. Repo: 123constante/bachata-website. Branch: `claude/tonight-onebox-draw` (already holds the approved drawing). Merge `origin/main` into it first. One PR.

Never run `gh api`. Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## The spec is the drawing's own files

Move these from `prototype/tonight-onebox/` into `src/components/tonight/` **unchanged** (small additions allowed, no rewrite): `MeetRounds.tsx`, `MeetPopup.tsx`, `meetPopup.css`. Point the prototype imports at the new place.

`prototype/tonight-onebox/hosts.tsx` (`PopHost`) and `scenes.ts` show which props each state gets, including the step line, the question, and when the question is hidden. `JoinBox.tsx` and `MeetAsk.tsx` in the prototype show the card behind and the reopen button; compare them with the live files and keep any difference small.

## Where it goes

Tonight page only. App Home and app Nights must not change. `MeetCard.tsx`, `meetCard.css` output and the 5th joiner's cream pop-up stay as they are. No switch. No database change.

Files: `src/pages/Tonight.tsx`, `src/components/tonight/MeetBoxes.tsx`, `JoinBox.tsx`, `src/modules/dancer-app/screens/meetup/meetHosts.tsx`, plus the three moved files and tests.

## Behaviour

- A pop-up opens after "Join the chat" while the chat is not open yet. It opens again on later visits that night while nothing is picked, unless closed this visit or another panel is open. Once closed, the join card has a button that reopens it.
- Cross, shade, Escape and phone Back close it. Closing saves nothing.
- A pick cannot be unselected ("Change party" only for unsure or unlisted).
- Before a pick: count and up to three blurred faces under the button. After: sharp faces with first names, and the "What happens next" box.

## Build rules (from an independent critic who only read code; verify each, and say which were wrong)

1. Under-5 join: Tonight shows the dark pop-up when there is no chat id, the cream sheet only otherwise, and clears "just joined" on close (useTonightMeet.ts:81, meetUpApi.ts:234, meetHosts.tsx:206).
2. Keep the night while the pop-up is up, so "The chat is open" can show (Tonight.tsx:36, App.tsx:64). Nothing polls for opening.
3. A pending `?see=who` counts as a panel open (MeetBoxes.tsx:64-66). Closing See who does not auto-open the pop-up that visit.
4. Share the card's state from `useCard` without copying it or changing app output (meetHosts.tsx:65,139,147). `meetUp.test.tsx` passes unchanged.
5. A picked party that is later removed (needsParty) counts as unpicked: auto-open and re-pick prompt (meetHosts.tsx:39,77,79).

## Check and report

The box says "We'll tell you." Find the code that really sends a message when the chat opens and name it (file:line) in the PR body. If nothing sends one, do not change the words: say so at the top of your report.

## Tests (each must fail if the behaviour breaks)

Auto-open rule (tonight, joined, nothing picked, not closed, no panel); reopen button; close saves nothing; picked option cannot be unpicked; "What happens next" shows the right count, singular at 1, hidden when the chat is open or nothing is picked; typed idea is kept when a save fails; signed out; load failure with "Try again"; reload; second save.

Six situations to answer in the PR body: signed out, no signal, reload or back, second save, account type, off or not loaded.

## Before the last push

Run the typecheck, unit tests, lint and every step of the CI jobs that apply. The drawing files were never type-checked, so expect small type fixes. Use HTML entities, not raw Unicode punctuation, in JSX. No `html` font-size assumptions: explicit px.

Record in the report: minutes spent and number of redos.

## What main lacks
- changes: dark join pop-up on the Tonight page -- grep: MeetPopup
- changes: round-button choices -- grep: MeetRounds

## Files
- src/components/tonight/MeetRounds.tsx
- src/components/tonight/MeetPopup.tsx
- src/components/tonight/meetPopup.css
- src/components/tonight/MeetBoxes.tsx
- src/components/tonight/JoinBox.tsx
- src/pages/Tonight.tsx
- src/modules/dancer-app/screens/meetup/meetHosts.tsx
- tests beside these

## Six situations
- Signed out: no pop-up; the join card behaves as live.
- No signal: pop-up shows one line and "Try again"; a typed idea is kept.
- Reload or Back: Back closes the pop-up; reload reopens it only if nothing is picked.
- Second save: a picked option cannot be tapped again; no second command.
- Account type: any signed-in dancer who joined; banned or not allowed sees the live stand-in message.
- Off or not loaded: no switch; while loading, three empty rounds.
