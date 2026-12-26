Branch: claude/hunt-failed-calendar
Size: 10 files, 300 lines
Brief-version: 2

# Bug hunt B4 B5 B63: calendar failed load, day sheet tab, deep link kept

## What main lacks
- extends: the calendar shows a failed month load as failed -- grep: isError in src/components/EventCalendar.tsx

## Files
- `src/components/EventCalendar.tsx`
- `src/components/calendar/CalendarPanel.tsx`
- `src/components/calendar/CalendarListView.tsx`
- `src/components/calendar/DayDetailModal.tsx`
- `src/pages/Index.tsx`
- `src/modules/dancer-app/gate/DancerAreaGate.tsx`
- one shared failed-state component only if none exists yet, and the tests

## The bugs
### B4 Parties and Classes calendar shows a failed load as an empty month
- Where: `src/components/EventCalendar.tsx:144` (calendar-dates) - CONFIRMED
- What the person sees: If the month fails to load, the grid has no dots and the list says 'No events found for January'. The person believes nothing is on, and there is no way to retry.
- How it happens: On /parties, tap Next month as the signal drops. After the retries fail, isLoading is false and rawEvents is undefined. events becomes [] and CalendarListView prints 'No events found for {month}', with a 'Clear filters' button that cannot help. For a non-London city with the All tab it shows the 'empty city' note instead.
- Proof: Read in code. C:/dev/Website/src/components/EventCalendar.tsx:144 takes only data and isLoading from useCalendarEvents; :148 turns a missing result into []; :401-421 renders skeleton, else grid or list. CalendarListView.tsx (about :289-297) then says 'No events found for <month>' (with 'Clear filters' on /parties and /classes, whose default category counts as a filter), and a non-London city gets the empty-city note. CalendarPanel.tsx:67 defaults to [] in the same way. getCalendarEvents goes through readRpcWithSchemaCacheRetry and the hook returns useQuery unchanged, so an error reaches the component and is ignored. Not run on a device.
- Long-term fix: Root cause: screens default query data to [] and never read isError, so 'failed' and 'empty' look the same. Add one shared three-way list state (loading / failed with Try again / empty) and use it in every consumer of the calendar events query: EventCalendar.tsx, calendar/CalendarPanel.tsx, pages/Index.tsx (about :89) and lib/seoLandingEvents.ts users. The empty-city note and 'Clear filters' must render only on a successful empty result. Same fix component as findings 16 and 34. EventCalendar.tsx and the CalendarListView/Panel area are on the density-excluded list: ask Ricky before editing. No migration. Guard: a table-driven test that mocks each list query to reject and asserts a retry control and no 'No events' / 'none yet' text.

### B5 Day sheet ignores the tab chosen on the calendar and can say "No parties found" on a day that has a class
- Where: `src/components/calendar/DayDetailModal.tsx:102` (calendar-dates) - CONFIRMED
- What the person sees: On /parties, switching the calendar to All or Classes and tapping a day still opens the Parties tab. A day with a dot can open to 'No parties found'.
- How it happens: 1. Open /parties in Calendar view. 2. Tap 'Classes' above the grid. 3. Tap a day with only a blue class dot. The sheet opens on Parties and reads 'No parties found'. Also: pick a tab inside the sheet, close it, open another day, and the old tab is still selected.
- Proof: DayDetailModal.tsx:38 useState(parentCategory) is set once. Lines 64-65 say 'sync' but only alias parentCategory. Lines 98-103 call setPopupFilter only in the onOpenChange open branch, and the Dialog is controlled with no trigger, so that branch never fires. EventCalendar.tsx:429-438 keeps the modal always mounted with no key, and the category tabs only set selectedCategory and selectedDay. CalendarPanel.tsx passes 'all', so there only the inner tab choice persisting applies. No test pins it.
- Long-term fix: Root cause is a copy of a prop held in local state with a sync path that cannot run. Fix in DayDetailModal: reset the filter when selectedDay or parentCategory changes, or have the parent key the modal by day and category. This covers both callers (EventCalendar, used by Parties and Classes, and CalendarPanel). Remove the dead 'sync' lines. Guard: a component test that rerenders with a new parentCategory, then opens a day and checks the active tab. The file is density-excluded, so ask the owner before changing it.

### B63 A failed gate read throws the dancer out of a deep link to /account and the link is lost
- Where: `src/modules/dancer-app/gate/DancerAreaGate.tsx:27` (dancer-person) - CONFIRMED
- What the person sees: Opening 'your chat is open' from an email, or reloading Edit, Nights or sign-up on a weak signal lands on the account page and later Home, never on the page asked for.
- How it happens: A dancer taps an email link to /app/party-chat/<id> on weak signal. dancer_area_gate_v1 fails twice (retry 1), area.status is 'error', and the gate does Navigate replace to /account with no returnTo. When the read works again RedirectIfAllowed sends them to /app/home. Back does not help because the entry was replaced.
- Proof: DancerAreaGate.tsx:27 redirects to the account home when area.status is 'error' or not allowed (except view-only tickets and the P506 welcome with returnTo). useDancerArea returns status 'error' for a failed or offline-paused read after one retry. So an allowed dancer on bad signal is silently moved away from the page they asked for. Fail-closed is documented as deliberate in the hook, and the server still enforces access in each RPC, so only the UX is at stake.
- Long-term fix: Keep fail-closed for showing member content, but do not treat 'could not check' as 'not allowed'. In DancerAreaGate, branch status 'error' to the standard error/offline screen with Retry at the same URL, and redirect only on a successful not-allowed answer. Check the other useDancerArea consumers (RedirectIfAllowed and navigation) keep their closed default. Guard: gate test for error (stays on URL, shows retry) and for not allowed (redirects).

## Rules
- Fix the cause once, reuse what the codebase has. One failed-load look everywhere: the app's existing standard error state with "Try again", distinct from empty and from loading. No new design.
- A failed refetch keeps the data already on screen.
- Each bug gets a test with a rejected read that fails on main. Run the new tests against the unfixed code first.
- File and line numbers below come from an audit: check them on the current main before changing.
- HTML entities in JSX, no raw Unicode punctuation. Large files go through scripts/safe-edit.py.
- Nothing spills sideways at 320 wide; tap targets use px sizes.
- PR body from the template, with "## Verified" and "## Not verified". Push once. Never merge, approve or deploy. Never run gh api.
- Calendar files: the owner allows changes for B4 and B5 behaviour ONLY. No density, spacing or layout change there.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- signed out: calendar is public; the member gate keeps its sign-in redirect for a real not-allowed answer.
- no signal: the whole case: error with Try again at the same URL.
- reload or back: the read runs again; a deep link is kept.
- second save: n/a because nothing is saved.
- account type: B63 only: member areas stay closed until the check succeeds.
- off or not loaded: that is this job.
