# ev-venue-desc fixtures B fix: the test page must not upload to real storage (PR website#3211, flag organiserMatchEventPage)

Size: 2 files, 50 lines
Design: none (no screen changes).

Never run `gh api`. Work on the existing branch `claude/ev-venue-desc-fixtures-b` (open PR #3211); push to it, open no new PR.

## Review finding (blocker)
`src/modules/organiser/p3/r4/__fixtures__/eventFixture.tsx` `useStubbedRpc` fakes `supabase.rpc` and (some cases) `supabase.functions`, never `supabase.storage`.
In a flyer case, picking a file under "Photos from your phone" calls `uploadEventPicture` (`shared/flyerUploadApi.ts`), a real `storage.upload` to the production bucket.

## Fix
- For every fixture case on this page (not only flyer cases), fake `storage.from(...).upload` and `getPublicUrl` locally: upload resolves with no error and touches no network, the public URL is under `https://example.invalid/`.
- Install it the same way and at the same time as the existing stubs (during render), and restore the real client when the page closes.
- Test in `__fixtures__/__tests__/eventFlyerFixture.test.tsx`: with a flyer case mounted, choosing a file goes through the fake (the real upload is never called) and after unmount the real `storage` is back. Run it against the unfixed code first: it must fail.
- Same file, line ~58: the test named "the empty case has no main picture" only checks the full case. Make the title say what it checks, or check the empty case.
- Change nothing else.

Done when `npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
