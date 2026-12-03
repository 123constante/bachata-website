# Handover: ticket editor errors, fix round 1 (PR #2772)

## Done
- Removed the "already saved" variant: `alreadySaved`, `existingNames` prop and its caller line, `RESTORED_SAVED`, `BACK_TO_TICKETS`, and the Back button branch with its draft clear. Save button always reads "Save ticket". Restored draft on a new ticket shows only the warn banner.
- Name-needed check now applies only when `isNew` or the name differs from the stored name, so an untouched edit of a blank-named ticket saves with no new error.
- Tests: replaced the alreadySaved tests with (a) restored draft whose name matches an existing ticket: warn banner, "Save ticket", Save writes, draft asserted present at write time; (b) blank stored name untouched edit: no name error.

## Verified
- New tests run against the unfixed code first: 2 failed (a, b). After the fix: all tickets3/__tests__ pass (185/185, 7 files).
- npx tsc --noEmit -p .: 0 errors. npm run check:mojibake: clean.

## Not verified
- No 390x844 walk, no prod shape survey (blank stored names / duplicate names), eslint not run.
