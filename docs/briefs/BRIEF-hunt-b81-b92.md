Branch: claude/hunt-b81-b92
Size: 5 files, 250 lines
Brief-version: 2

# WEBSITE: hunt B81 + B92 a failed read is not "loading" for ever or "No one found"

B81: `p3/v2/PriceSheet.tsx` stays on "Loading" for ever when the Stripe state read or the ticket types read fails. `useStripe` (p3/tickets/data.ts) returns state null both while waiting and after a failure. Expose failed + refetch and show the failed state with Try again; keep typed input. A failed per-night prices read must not leave read-only fields with a Publish button that only closes the sheet.

B92: `p3/v2/PeoplePickerScreen.tsx` shows "No one found" plus the invite row when the search failed or is paused offline. For all three queries on that screen: say the read failed, offer Try again, and hide the invite row while failed or paused.

Rules: reuse the failed-load pattern of commit 11b7266d8 (#3708). No layout change on the normal state. Typed input is never lost. Use HTML entities in JSX. Do not change what other callers of `useStripe` see. If the file cap is not enough, fix the bug inside the listed files and name the rest in the PR body.

## What main lacks
- changed: a failed price read shows Try again instead of "Loading" -- grep: isError in src/modules/organiser/p3/v2/PriceSheet.tsx
- changed: a failed people search is not "No one found" -- grep: isError in src/modules/organiser/p3/v2/PeoplePickerScreen.tsx

## Files
- `src/modules/organiser/p3/v2/PriceSheet.tsx`
- `src/modules/organiser/p3/v2/PeoplePickerScreen.tsx`
- `src/modules/organiser/p3/tickets/data.ts`
- `src/modules/organiser/p3/v2/__tests__/priceSheetReadFailed.test.tsx`
- `src/modules/organiser/p3/v2/__tests__/peoplePickerReadFailed.test.tsx`

## Six situations
- Signed out: unchanged.
- No signal: a failed or paused read says so with Try again, never shown as loading for ever or as no match.
- Reload or Back: unchanged, the read runs again.
- Second save: unchanged.
- Account type: unchanged.
- Off or not loaded: unchanged.

## Checklist
Done when:
- A new test fails before the fix and passes after it.
- `npm run test:unit`, lint and typecheck (tests included) pass.
- Push once. Never merge, approve or deploy. Never run `gh api`.
