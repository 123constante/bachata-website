# Hunt follow-up P779: one tap, one manager link

Brief-version: 2
Size: 2 files, 60 lines
Branch `claude/hunt-w3-p779-copylink` from main. One PR. No database change, no new flag, no look change.

## Why
`teamR2Screens` test `hunt_w3_b89_fixed` is flaky and turns main red (run 52026327138). Cause: a second tap before one redraw mints a second manager link.

## What main lacks
- A ref guard on Copy and WhatsApp -- grep: copying.current

## Fix
- In `AddSomeoneR2.tsx` add `const copying = useRef(false);`, clear it in `onSettled` of the `mint` mutation, and in `copy` and `whatsapp` return early when `mint.isPending || copying.current`, setting it just before `mint.mutate`. It must not block a later tap, and must not block the path that reuses the stored `url`.
- In the same file, when the clipboard refuses, the shown `Copy this link: <url>` line must stay until the next successful copy; the next tap must not clear it first.
- Tests: the flaky test passes with a 200 ms delayed mint; add one for the double tap on WhatsApp.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because the screen needs a signed-in organiser and this does not change that.
- No signal: the guard clears on failure so the person can tap again.
- Reload or Back: n/a because the minted link lives only for this screen visit, unchanged.
- Second save: a second tap while minting does nothing.
- Account type: n/a because roles are unchanged.
- Off or not loaded: n/a because no flag or loading state changes.

## Files
- src/modules/organiser/team/AddSomeoneR2.tsx
- src/modules/organiser/team/__tests__/teamR2Screens.test.tsx
