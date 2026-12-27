Teacher way in, part 1 of 2 (docs/briefs/BRIEF-teacher-way-in-entry.md on `brief/teacher-way-in-entry`). A teacher finds their listed page, proves their email with a code and owns it. Flag `teacherWayIn` (`VITE_ENABLE_TEACHER_WAY_IN`), default off, remove by 2027-01-24. **Do not turn it on before part 2**: a finished claim goes to `/teach/questions`, which does not exist yet.

## What is in it
- `/teach`: find yourself, "is this you?", page taken (report), email code. The step is in the address, so Back is one step; typed answers survive an error and a reload.
- Home popup (signed out, after 5 seconds, once per browser), the box on live teacher pages, and the /teachers links.
- `src/modules/teacher-way-in/draft.ts`: the hand-off to part 2.

## For the owner to decide before the flag goes on
1. "Tell us it is you" asks for a few words, but the live `report_teacher_page_taken_v1` takes only the page id, so **the words are never sent**.
2. A new person who taps the link in the email (instead of typing the code) gets the dancer questions first: `AuthCallback.tsx` exempts only the organiser door. Typing the code is not affected.
3. "Add your styles" on /teachers opens `/teach` for everyone, as briefed. A signed-in teacher who already owns a page can no longer reach the editor from there.

## Changes beyond the drawing
- "Message us" and "Try again" lines, and "Send a new code" after 3 wrong codes or a run-out code. "Teacher" when there is no city (15 live pages have none).
- Files outside the brief's list: route and flag registries, `AppChrome` (no site header on `/teach`, as drawn), `profileCompletion` and `oldPhotoSheetModel` (no reminders over it), `personScopedStorage` (typed answers cleared at sign-out).
- Isolation allow-list: 3 new seams, because the approved screens use the sign-up poster frame. Knip baseline: 5 drawn screens in `Journey.tsx` that part 2 uses.
- The older teacher page looks (worlds, classic) do not get the box.

## Verified on real data
- Shapes surveyed: read-only, counts only, 129 live teacher pages: 110 free (15 with no city, 40 with no photo), 19 taken (7 of them without claimed_by), longest name 23 characters. The four live function bodies were read for every refusal code.
- Checks run: full unit suite once: 45168 passed, 25 failed. 8 were real and are fixed (terms links, stylesheet import) and re-run green; the other 17 (5 files: 4 database contract files and integrityCouldNotRun) fail the same way on main in this sandbox; tsc 0 errors; integrity, legacy, image-width, artifact-policy, p3-specs, entry-point, going-legacy, mojibake, isolation and knip guards pass. Browser walk at 390x844 on a dev server reading live public data, with sign-in, search and claim answers faked.
- NOT verified: a real claim, report or emailed code against production (they write). Already failing on main, unchanged here: lint:architecture, check:onboarding-write-doors, check:images; check:lazy-route-css (27 names, none ours); check:p3-refusal-reasons, check:bundle-budget and check:first-load-requests cannot run in this sandbox, on main either.

## Phone QA
- Sizes checked: 390x844 and 320x568, nothing spills sideways, every control on the new screens at least 44px high
- Walked: find (4 states), is this you, taken, tell us, message sent, email, code (normal, wrong, too many, already has a page), claim to hand-off, home popup and Escape, teacher page (free, mine, taken), /teachers. Text positions, sizes and colours compared with the drawn specs at 390x844; the only differences are the button being on once a code is typed and the added "Message us" line
- Not verified: a real phone, and teacher photos (the image host is blocked in this sandbox)

Preview: see the Vercel comment on this PR (the worker has no Vercel token, so it could not read the URL).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCs6cDYJ7tVTNFsCXy
