# pause-until W4 handover

Done: back_on threaded through snapshot types, parser, page model (`page.backOn`) to EventPausedBanner; banner shows "Back on Wed 20 Jan." behind flags.pauseUntil (London date, no year in the current year). Flag off / null / past / bad string keep today's words. SEO/JSON-LD untouched.

Verified: vitest src/modules/event-page + eventPageContract (57 files, 507 tests pass, incl. new banner tests for flag off, date, null, past, bad string, and the model test); check:mojibake clean; tsc run on the pre-commit tree: 0 errors in branch files.

Not verified: browser walk at 390x844 (not done); production data shape survey (not done; Supabase not queried); full `npm run pre-ship` and full CI jobs; the past-dates line in a browser. PR not opened (plain git only; gh forbidden). Needs owner to open the PR from claude/pause-until-w4.
