# Brief: feat(signup): unfinished dancers resume where they left off; reminder link pages (P769 P771)
Brief-version: 2
Branch: claude/bring-back-site
Lane: careful (sign-in). Repo 123constante/bachata-website. One PR.
Size: 22 files, 1300 lines
Design: frozen drawing on branch claude/bring-back-draw (prototype/bring-back/). Screen files MOVE into the app as they are; small additions only. Specs: docs/briefs/bring-back-spec/*.json on the brief branch (exact CSS, sizes, text per case). Match at 390x844; nothing spills at 320.

Never run `gh api` in this repo (permission prompt hangs you). Read brief-branch files with `git fetch origin brief/bring-back-site && git show FETCH_HEAD:<path>`.

## Database (live on prod; write no SQL; admin migration 20270328100404)
- photo_nudge_resume_v1(p_resume) : authenticated. {ok:true, match, masked_email} or {ok:false, reason:'link_not_valid'}. Signed out raises 42501.
- photo_nudge_snooze_v1(p_token) : anon, p_token = stop token. {ok:true, reason:'queued'} or {ok:false, reason: 'used_up'|'stopped'|'link_not_valid'}.
- photo_nudge_stop_v1(p_token) : unchanged.
- Email button: /app/welcome?r=<resume token>. Email stop link: /stop-photo-emails?t=<stop token>, third email adds &last=1.

## What to build
1. public/reminder-wall.jpg: copy from the brief branch (`git checkout FETCH_HEAD -- public/reminder-wall.jpg`). Do not redraw or recompress. The emails already point at it, so it needs no switch. Do NOT ship prototype/ faces or wall.jpg.
2. New switch `resumeOnSignIn` (VITE_ENABLE_RESUME_ON_SIGNIN, "Remove by 2027-01-11"), with its FLAG-LOG/docs entry as the repo requires. Off = today exactly: no resume, no welcome screen, no wrong-account screen. The stop page works either way. Active only with dancerSignupPoster on.
3. Resume (switch on). An unfinished dancer (first unanswered step from posterResume in onboarding/modelV3.ts; finished = first name, city, dance role, photo) who SIGNS IN by any door (/auth code, popups, magic link, My tickets) goes to the next unanswered question with a "Not now" (PosterFrame gains onNotNow). "Not now" goes to the page they were heading to (event address kept), else Home. Once per sign-in; an already signed-in visit is not a sign-in. Only the photo missing: open the live photo screen (unchanged; do not edit screens/photo/*; check it has a way out and say so in the PR). Unchanged, no questions: claim link, organiser door, organiser invite, ticket checkout, hidden (delete-asked) account (restore page), complete profile. A slow or failed completeness read keeps today's landing and never blocks. No resume loop. Accounts that run a page are resumed like everyone else.
4. /app/welcome?r=: signed out -> sign in (code), and ?r= survives; then WelcomeBack ("Step in" / "Not now"), first unanswered question. Signed in as a different account (match false) -> WrongAccount: "Sign out and continue" returns to the same link after sign-in; "Go to Bachata Calendar" stays signed in; show signed-in email and masked_email. Never change the wrong account's profile. Bad token: plain sign-in then as item 3. Finished: Home, no welcome. WelcomeBack is shown ONLY from the email button; other resumes go straight to the question. Phone Back from welcome = previous page, nothing changed.
5. Faces on WelcomeBack: the one picture /reminder-wall.jpg, alt "Teachers and DJs from our calendar, and one empty square: you?". Broken picture = cream block, words and button stay. The button never waits for it.
6. Stop page (src/pages/StopPhotoEmails.tsx): drawn version. Pause first: "Remind me next month" (snooze) or "Stop all reminders". `last=1` = stop only. used_up -> stop-only page; stopped -> "Stopped"; never the connection line for these; a repeat tap is safe; a failed call shows the drawn error and the button stays. Opening the page changes nothing. No name shown.
7. Breadcrumb "Photo emails" -> "Reminder emails" (src/lib/breadcrumbs/siteIa.ts); address stays; update tests pinning old words. Privacy page line, exact words: "We may email you about an unfinished profile; you can stop this from any reminder. Reminders show public teacher and DJ photos; ask us to leave yours out."

## Failure list (test each)
Nested returnTo lost on a first sign-in; forged or old token; slow completeness read; resume loop (Not now -> page -> back to questions); in-app browsers without storage; reload and second tap; no signal (typed input never lost). Do not worsen "answered no partner, asked again".
Add a table test: sign-in door x account state x destination, one row each. Answer in the PR, per screen: signed out, no signal, reload/back, second save, account type, off or not loaded.

## Checks
Typecheck including new test files, unit tests, lint, and the CI jobs that apply, before the last push. e2e specs run with the switch unset and must stay green.

PR body from the template. End with the [worker-done <ticket>] commit.
