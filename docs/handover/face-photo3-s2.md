# face-photo3 s2 handover (job B2: is it a real photo)

PR: #3752 (opened by the bot). Branch: claude/face-photo3-s2.

NOT done: the PR description. `gh pr edit` is refused in cloud sessions and the task forbids gh api, so the bot's TO FILL lines are still there and its two description checks stay red. Paste the text under the line below into #3752 (both checks exit 0 on it).

Done: everything in the brief. Left: nothing here. Later jobs: OldPhotoSheet, PersonFlow, raffle PhotoStep and the dancer app photo screen do not use the shared uploader yet, so they do not get this check.

tsc run on 4d0d4df (all code; later commits are docs only): 0 errors.

---

## Summary
- After the browser's own photo check, the shared uploader asks `photo-face-check` whether the picture is real. It sends a copy of the crop, at most 512 px, never the picked file.
- "drawn": refused, nothing sent or saved, the old photo stays. "tomorrow": the uploader stops until the page is opened again; the server keeps the day's count.
- Anything unclear lets the photo through: signed out, offline, any error, a bad reply, or 8 seconds without an answer.
- Answers are kept in memory only, by account and picked file, so the same file is not asked twice.
- The privacy page now says a small copy goes to Anthropic and is not saved.

**For the owner to know**
- The answer is remembered for the whole picked file, as the brief asks. So someone refused because the first crop showed a poster stays refused for that file until they reload, even after picking it again and moving the box. The other way round, a file that passed once is not asked again for another crop. Remembering the crop instead would fix both, at the cost of more checks.
- `face_photo2:check_failed` is also reported for a signed-out or offline person, as the brief lists them. Expect some of these that are not faults.

**Tests changed, and why**
- `AvatarUpload.test.tsx` (a seventh file, not in the brief): its "whose photo is it" table lists session reads in order, and the check now makes one more. One read added per row; every expected result is the same.

## Verified on real data
- Shapes surveyed: production, read-only counts: 406 dancer profiles, 256 with a photo, 150 without, 0 empty strings. The check has never run yet (0 rows in both of its tables). The deployed `photo-face-check` source was read and matches the brief.
- Checks run: table tests for every browser result x every server answer (78 tests), uploader tests for drawn, tomorrow, couple act, slow answer and offline. tsc, build, knip, dancer-area isolation and mojibake pass. Unit suite: 44,642 passed, 18 failed. 17 of those, in five files that need a database key or git setup missing here, fail the same on main; `teamR2Screens` failed once and passed when run again. `npm run lint`: eight links red, the same eight on main.
- NOT verified: a real call to the deployed function or a real drawing judged by it; a signed-in upload and save on a deployed preview; a real phone; a HEIC file. The bundle size, lazy CSS, first-load and `check:images` checks could not run or were red in this sandbox, naming only files this PR does not touch; they were not compared with main, so rely on their CI jobs.

## Phone QA
- Sizes checked: 390x844 and 320x568 (privacy page: 390x844 and 320x844)
- Walked: the uploader in a local test page, with the real face check and the real Supabase client, and only the server's replies faked: real, drawn, tomorrow, 500, 403, no answer (passed after 8.6 s in all) and signed out (no call made). Light and dark. Nothing spilled sideways, typed text stayed, the copy sent was 512x512 and 44 KB, and the same photo again made no second call. The privacy page.
- Not verified: the pages that hold the uploader on a deployed preview; a real phone.

Preview: the Vercel link is in the checks on this PR.
