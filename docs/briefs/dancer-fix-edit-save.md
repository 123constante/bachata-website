# BRIEF 6: edit profile is easier to finish, and passes the access checks

Fixes: F10 (P2), F13 (P2). Repo: Website. Screen with saves: deep review. Behind a switch, off. No code in this brief.

## Problem

- Edit my profile is about 5000 px long at 390 px wide. "Save changes" is only at the very bottom.
- Languages is an open list of about 185 tick boxes starting at Abkhazian, scrolling inside the page. Each tick box is 22x22.
- Checker results, same in two runs: inactive tab words (grey on cream) fail contrast; the "Select nationality" placeholder fails contrast; one button on Edit has no name for screen readers; one label does not match its visible text.

## Decisions (owner, 2026-12-04)

- The sticky Save bar uses src/lib/keyboard/useKeyboardInset.ts: it sits above the keyboard and hides while the keyboard covers the focused field.
- Chosen languages show as chips; the search list shows rows only after typing.
- Deep review: this is a save path. Typed input is never lost on any error.

## Files (max 5)

- `src/modules/dancer-app/screens/edit/EditScreen.tsx` (grep first; read slices)
- the languages picker component it imports
- `src/modules/dancer-app/shell/DancerAppShell.tsx` or its stylesheet (inactive tab colour)
- the dancer app stylesheet holding the placeholder colour
- one test file

## Acceptance test

1. "Save changes" is reachable without scrolling to the end: it stays in view while the form is dirty. It must not cover more than 72 px of the screen and must not hide the field being typed in with the keyboard open.
2. Languages shows only chosen languages until the dancer types in "Search languages"; each row's tap area is at least 44 px high (px, not rem).
3. Typed input is never lost: every field keeps its value after a failed save (offline) and after opening and closing the languages list.
4. Saving an untouched form sends nothing (Save disabled with its reason, as today).
5. The inspector's checker reports no contrast, button-name or label findings on `/app/me/edit` and on the tab bar.
6. Switch off: unchanged.

## Screens to re-walk

`/app/me/edit` in full: every chip, both "Add" buttons, languages search, save with a change, save offline, leave with unsaved edits. Then `/app/me` and `/app/page` to see the saved values.
