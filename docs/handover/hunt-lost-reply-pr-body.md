## Summary
When the reply to a request is lost, the site no longer guesses the answer.

- **B59, deleting an account:** a lost reply used to say "your account was not deleted" even when it had been. Now the page asks the account's own deletion status. If the account is hidden, it goes to the normal "deleted" page. If that cannot be confirmed, it says "We could not confirm that. Check your connection and try again."
- **Platform errors count as no answer:** codes such as `WORKER_LIMIT` (546) or `IDLE_TIMEOUT` (504) can arrive after the delete went through. "Not deleted" now appears only for the delete function's own pre-delete codes, or for `delete_failed` / `media_delete_failed` when the status is `none`.
- **B76, erase and export links:** a dropped connection used to say "This link is not valid". Now it offers Try again. Only a known refusal from the server says the link is not valid, in plain words.
- **Erasing twice is safe:** if the erase reply is lost, a second tap finds it already erased.

No database, save or edge function change.

## Verified
- The five affected test files pass: 167 tests, including the new 546 `WORKER_LIMIT` row.
- Phone-size browser walk, 12 of 12 (details under Phone QA).
- `tsc`: 0 errors, new test files included.
- Knip, mojibake, integrity, legacy tables, legacy program RPCs and dancer-area isolation pass.

## Not verified
- The new tests were not run against the unfixed code.
- Full unit suite: 17 failures, none in files this PR touches. 12 are live-database contract tests, which fail here with "Invalid API key". 5 are in `tests/integrityCouldNotRun.test.ts` and fail the same way on main.
- Already red on main, with the same output here: `lint:architecture`, `check:rpc-typing`, `check:wallclock-brand`. `check:images` is also red on both, with the same 26 missing `loading` attributes.
- GitHub check results and the preview URL: neither could be read from this session.

## Verified on real data
- Shapes surveyed: read-only on prod. Guest links: 8 exist, all guest list, all already used, their entries gone. The live erase, export and deletion-status functions and the deployed `account-erase` were read: every reason and code they return is handled.
- Checks run: 167 tests in the affected files, full unit suite, tsc, knip, mojibake, integrity, dancer-area isolation, browser walk at 390x844 with mocked replies.
- NOT verified: a real delete or erase against production (never run on purpose); an unused real link (none exist); GitHub check results.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways scroll at either.
- Walked: erase and export links (no signal, Try again, opened, not valid, already used); erase with a lost reply, then a second tap; account delete with a lost reply (status none and pending), 546 WORKER_LIMIT, and delete_failed. All replies were mocked.
- Not verified: a real phone, Safari, and the Vercel preview.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEhrnnvdHwzeDPJwHZ
