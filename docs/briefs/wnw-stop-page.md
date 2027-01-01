# Brief: who needs what: stop page for the profile reminder email
Brief-version: 2
Branch: claude/wnw-stop-page
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 8 files, about 150 lines
Design: docs/briefs/wnw-mockup.md on branch origin/brief/wnw-stop-page (approved by the owner). Open its "Member's stop page" tab states in the source (function stopView). It replaces the old drawing branch: copy nothing from origin/draw/who-needs-what.

## Goal
The "Stop profile reminders" link in the profile reminder email opens a page that stops it. No sign-in. This PR goes live before the email can be sent.

## Read the brief and files with git only
Never run `gh api`. Use `git fetch origin <branch>` and `git show FETCH_HEAD:<path>`.

## What main lacks
- no page behind the profile reminder stop link -- grep: profile_chase_stop_v1

## Files
- src/components/AnimatedRoutes.tsx
- src/components/catchallClientPaths.ts
- app/lib/eventRootForward.ts
- src/lib/joinAsk.ts
- src/lib/breadcrumbs/siteIa.ts
- src/pages/StopEmailsView.tsx (new, only shows things)
- src/pages/StopProfileReminders.tsx (new, data)
- src/pages/__tests__/stopProfileReminders.test.tsx (new)

## What to build
1. Route /stop-profile-reminders?t=<token>, registered everywhere /stop-photo-emails is registered (grep it).
2. Look: the same as the stop-only view of src/pages/StopPhotoEmails.tsx (poster look, around lines 110-127). No "Remind me next month".
3. Words, exactly:
   - Ask: poster "Stop reminders?"; "We emailed you about your dancer profile."; button "Stop profile reminders"; under it "Ticket emails and sign-in emails still arrive."
   - Done: "Stopped"; "You will get no more profile reminders. Ticket emails and sign-in emails still arrive."
   - Failed: above the button "That did not work. Check your connection and try again."
   - No token: "This link does not work"; "Use Unsubscribe in your email app, next to our name." Nothing to press.
4. Opening the page changes nothing and calls nothing (mail scanners open links). Only the button calls rpc profile_chase_stop_v1({ p_token }). It answers {ok:true} for repeat and unknown tokens: show "Stopped". Never show "Stopped" unless the server answered ok.
5. noindex, and the token never goes into analytics, breadcrumbs or error reports (do what the photo stop page does).

## Do NOT touch
Calendar density-exempt files, src/components/ui/dialog.tsx, src/pages/StopPhotoEmails.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files. Exception: a guard test that lists routes may be updated if it goes red.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the normal case; the page works with no sign-in.
- No signal: button stays, retry line, never "Stopped".
- Reload or Back: reload shows the question again; pressing again still answers "Stopped".
- Second save: button disabled while sending; a repeat is harmless.
- Account type: n/a because the token is the only proof; same page for everyone.
- Off or not loaded: a missing or empty token shows "This link does not work"; lazy chunk uses the same loader as the photo stop page.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; nothing spills sideways at 320 wide; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
