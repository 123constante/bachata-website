# Fix round: website#3080 (new event page frame, flag organiserMatchEventPage)

Size: 3 files, 120 lines

Work ON the existing branch `claude/ev-shell-w1` (PR #3080). Do not open a new PR. Under 120 lines changed.
Files: `src/modules/organiser/p3/v2/eventShell.css`, `v2/EventShell.tsx`, `v2/__tests__/matchEventShell.flag.test.tsx`.
Flag off must stay byte for byte as it is. All CSS scoped with `:has(.evs-page)` or under `.evs-page`; nothing leaks.

1. **Tab bar covers the footer.** The drawing has NO tab bar and no grey exit bar on the event page. Hide both, same pattern as `p3/new/newNight.css:2`:
   `.p3-frame:has(.evs-page) .r4-exit, .p3-frame:has(.evs-page) .r4-tabs { display: none; }`
2. **Footer covers the "Put it live" bar and the Undo toast.** `GoLiveBar.tsx` sticks at `bottom: var(--tabbar-h, 64px) + safe area`; `.v2-toast` sticks at `bottom: 64px` (`v2.css:21`).
   Under `.p3-frame:has(.evs-page)` set `--tabbar-h` to the footer height (73px; larger when the footer shows the `.evs-why` line, which may wrap to two lines) and set `.v2-toast` bottom to the same height + safe area. If a draft shows the Put it live bar and a toast, neither may sit under the footer. Do not edit GoLiveBar.tsx or v2.css.
3. **"Share the event" shares one night.** In the Every view the link must carry no `occurrenceId` (also when `sheetLink` is passed with one). Test `not.toContain('occurrenceId')`; the night view still has it. The share sheet title must match the button that opened it.
4. **Page bottom padding:** `calc(120px + env(safe-area-inset-bottom))`, and enough for the draft footer with the why line.
5. **gap: 0 loses to look.css** (same specificity, loaded later) with `organiserLookNight` on: raise specificity, e.g. `.p3-frame .ev2.ev2-page.evs-page`.
6. The date line (`evs-l1`) is an `h1` (reset margin and keep the exact size/weight). The "Link copied" message is cleared when the share sheet closes and reopens.

Tests: add one per 3 and 6; for 1 and 2 assert the rules exist in eventShell.css (read the file). Each new test must fail on the current head.
Run tsc and the organiser tests; push to the same branch with `[worker-done <ticket>]` in the last commit subject.
