# Brief: feat(account): three honest extra steps before delete account
Brief-version: 2
Branch: claude/delete-steps-draw
Lane: normal, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 900 lines
Design: https://claude.ai/artifact/1opS189fxKeWwcfkbabVsU (FROZEN; code of it = prototype/delete-steps/ on this branch)

## Goal
Build the owner-approved drawing into the app. Owner said "build this" 2026-12-31. No switch (undo = revert the PR).

## What main lacks
- A "Why are you leaving?" step before the delete-account confirm box -- grep: delete_why_messages

## Spec (the drawing is the spec; do not rewrite it)
- prototype/delete-steps/views/DeleteSteps.tsx MOVES (git mv) to src/components/account/DeleteSteps.tsx with its markup, classes and words unchanged; small additions only. A guard refuses a rewrite. Point prototype/delete-steps/main.tsx at the new path.
- main.tsx in that folder shows every state with made-up data: read it, and wire real data to the same props (in a separate data file or AccountSettings.tsx, never inside the view).
- SettingsDeleteCard and DeletedWords in the same file are the new words for Settings home and AccountDeleted.tsx.
- Theme Ember, as Account settings uses live.

## Files
- prototype/delete-steps/views/DeleteSteps.tsx
- prototype/delete-steps/main.tsx
- src/components/account/DeleteSteps.tsx (new)
- src/pages/AccountSettings.tsx
- src/pages/AccountDeleted.tsx
- src/pages/AccountRestore.tsx
- src/pages/Privacy.tsx
- src/lib/accountSettings.ts
- src/lib/trackAuthStep.ts
- tests/fixtures/auth-funnel-contract.sql
- src/lib/__tests__/trackAuthStep.contract.test.ts
- src/lib/__tests__/accountSettings.test.ts
- src/pages/__tests__/AccountSettings.test.tsx
- tests/e2e-build/account-delete.build.spec.ts

Other existing tests/snapshots that fail only because of these approved changes (AccountSliceB, journeyConsistencySite, today snapshot, the account-settings e2e spec, tests/client/AccountSettingsSignOutC): update them and say why in the PR body.

## Counter names (database job runs in parallel on admin branch claude/delete-why-db)
delete_why_messages, delete_why_stopped, delete_why_privacy, delete_why_broken, delete_why_other = 'delete_why_' + ReasonId. Outcome ok. One per visit, sent on leaving step 1, nothing picked = nothing sent. delete_hide_instead counts a tap on the hide button. Add the five to AUTH_FUNNEL_STEPS (59 to 64), tests/fixtures/auth-funnel-contract.sql and the contract test. The PR merges only after the database is applied.

## Route (after both attacks, 2026-12-31)
Settings > "Delete account" >
0. Live check states kept: "Checking...", check failed + Try again, blocked (reason + names + way out: email us; no DELETE box). Steps start only when allowed. A background refetch with data held never throws the person out.
1. Why are you leaving? Optional. A tap only selects; "Continue deleting" moves on, also with nothing picked. No free text. Reasons (drawing draft): Too many messages / I don't dance here any more / Privacy / Something didn't work / Something else. "Too many messages" shows a small "Email settings" link only if such a setting exists (not traced: omit until traced).
2. Before you go (new wording, replaces the four live lines):
 - "This hides your account. It does not erase your data. For a full erase, ask us at <email>."
 - "Sign in within 30 days to undo it. Your account and profile come back; raffle entries and wins do not."
 - "You leave the raffle. An unused free entry is cancelled."
 - "Tickets you bought still get you in. Keep the email with the QR. Nothing is refunded. Signing in to see My tickets undoes the delete."
 - "You stay on guest lists, but we will not email you if one is cancelled."
 - Organiser, videographer and vendor pages stay public.
 - Several-emails note (flag on) stays here.
 - "Download my data" as a quiet text link.
3. Hide instead? Only when visibility reads "visible"; loading, error, none or hidden skips straight to step 4, no waiting. "Hides your dancer, teacher and DJ pages" (only the ones they have). "Hide my profile instead" hides right there (the live confirm sheet, "Yes, hide it"), then says "Hidden" with Undo; failure says so and stays. Equal-size buttons.
4. Type DELETE (any case), red button. Late refusal shows the live blocked box.
Each step is one history entry: phone Back goes one step and keeps the pick; Back from step 1 goes to Settings. Reload reruns the check and starts at step 1.

## Can go wrong
- "Continue deleting" visible without scrolling at 390x844 and 320x844, on every step.
- No guilt words, no "Keep my account", no "are you sure".
- Counter or network failure never blocks a step or the delete.
- No signal at step 4: typed word kept, live error lines. Busy button on delete and on hide.
- Late refusal after three steps (admin-archived profile, rate limit): step 4 shows why.
- Counts: counter stays above the steps (a remount double counts); one reason sent, on leaving step 1. delete_hide_instead counts a tap.
- "Why" counts need database work (table check, writer allowlist, step list, contract test). Approved.
- Same "hidden" promise also on Settings home and AccountDeleted.tsx:22-24, and the live hide sheet says "will disappear from the site": reword in this job.

## Journeys (only actor: signed-in person; admin only reads counts)
J1 Settings > Delete account > steps 1-4 > DELETE > signed out, /account/deleted.
J2 Direct link / bookmark to /account/settings/delete: same, starts at step 1.
J3 Signed out on that link: live sign-in gate, returns here (BACK_TO_ME_PATHS) and starts at step 1.
J4 Blocked (sole organiser etc.): live reason + names + "email us"; no steps, no DELETE box.
J5 Continue at every step without answering anything.
J6 Hide instead > confirm > "Hidden" + Undo > leaves, or continues deleting.
J7 Phone Back: one step back, pick kept; from step 1 to Settings. Header/breadcrumb leaves; next visit starts at step 1.
J8 Reload or tab restored: check reruns, step 1.
J9 "Download my data" on step 2, then continue on the same step.
J10 Late refusal or error at step 4: live box / line, typed word kept.
J11 Signed out in another tab mid-steps: falls to J3.
J12 Already deleted account signing in: live restore page, never these steps.

## Data sources
- my_account_erase_check_v1: blockers only. Does not test admin-archived profile or rate limit (those refuse late).
- useMyProfileVisibility: dancer_profiles.is_active of own persona; none / visible / hidden / loading / error. Anonymous user stays loading: step 3 only on "visible".
- my_profile_disable_v1: sets is_active=false. Covers dancer, teacher, DJ. Not organiser, videographer, vendor; going list keeps first name.
- account-erase > my_account_delete_v1: archives profile, out of raffle, keeps orders, tickets, guest list, going, sign-in.
- my_account_export_v1: on tap; no tickets in it.
- DeleteEmailsNote: only with flags.severalEmails.
- auth funnel counter: new reason step names (table check, writer allowlist, AUTH_FUNNEL_STEPS, contract test).

## Grid (column "past", "cancelled", "many": n/a for all rows, the screens list no dated or long data)
| screen | empty | one | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|
| 0 check | n/a: check always answers | mocked (blocked reason) | mocked | mocked | mocked (sign-in gate) | mocked (same as loading) |
| 1 why | mocked (nothing picked) | mocked | n/a: no read | n/a: no read; counter failure silent | n/a: behind step 0 | n/a: static |
| 2 before you go | n/a: fixed lines | mocked | n/a: emails note loads by itself | mocked (export fails) | n/a: behind step 0 | mocked (export busy) |
| 3 hide | mocked (skipped) | mocked | mocked (skipped, no wait) | mocked (hide fails, stays) | n/a: behind step 0 | mocked (hide busy) |
| 4 DELETE | mocked (button off) | mocked | mocked (Deleting...) | mocked (refused, unconfirmed, late block) | n/a: behind step 0 | mocked |
| Settings home + Account deleted (reworded lines) | n/a: fixed text | mocked | n/a: unchanged | n/a: unchanged | n/a: unchanged | n/a: fixed text |

## Silent decisions (my defaults)
S1 Reasons: Too many messages / I don't dance here any more / Privacy / Something didn't work / Something else. No "Email settings" link (no such setting traced).
S2 One reason counted per visit, sent on leaving step 1; nothing picked = nothing sent. Looked up when you ask; no screen or email.
S3 Step 3 says "Hides your profile, including any teacher or DJ page." (no extra lookup). "Organiser pages stay public."
S4 After hiding: "Hidden. Undo", plus "Back to settings" and "Continue deleting".
S5 DELETE accepted in any case; keyboard starts in capitals.
S6 "Hidden from everyone" wording fixed on Settings home, Account deleted page and hide sheet in the same job.
S7 Lines stay the same for everyone (owner pick), raffle and ticket lines included.
S8 Blocked and error states use today's live look (one standard design).
S9 No switch: undo = revert the PR. Not money or sign-in. Risky (changed flow): I walk it at 390x844 first.

## Critique 2026-12-31 (keep + fixes; owner picked Pro)
C1 Hide then delete then restore returns HIDDEN: screen 2 adds "If you hid your profile, it stays hidden until you show it again."
C2 Screen 2 keeps "You are signed out on every device."
C3 Wording fixed together in five places: Settings home, Account deleted, hide sheet, Privacy.tsx (~l.115, also "everything we hold": export has no tickets), AccountRestore.tsx (~l.47).
C4 Back to step 3 after hiding shows "Hidden. Undo" again, never skips it.
C5 S5 reverses the capitals rule (accountSettings.ts comment, tests, hint): update them.
C6 ?from=app is kept through all steps.
C7 Build order: DB step names, app list + contract test, shared hide code, one parent holds check, counter, pick, typed word. Real delete-and-restore walk on a test account, hide first included.

## Done sentences
D1 Every step shows "Continue deleting" without scrolling at 390x844 and 320x844, with nothing picked.
D2 No step repeats, loops or says "are you sure" or "keep my account".
D3 Phone Back goes one step and keeps the pick; typed DELETE is never lost on any error.
D4 Hide offer appears only for a visible profile, hides there and then, and Undo shows it again.
D5 A failed or offline counter or hide never stops the delete.
D6 No line on screen promises more than the code does (tickets, guest list, raffle, public pages).
D7 A blocked person sees why and how to get help, and no DELETE box.
D8 One reason per visit is counted, with no name or id.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: live sign-in gate, returns to this screen, starts at step 1 (also signed out in another tab).
- No signal: check failure shows Try again; counter and hide failure never block; delete failure keeps the typed word.
- Reload or Back: Back is one step with the pick kept; from step 1 to Settings; reload reruns the check, step 1.
- Second save: delete and hide buttons are busy while running; one reason counted per visit.
- Account type: blocked (sole organiser etc.) sees reason and help, no steps; hide offer only for a visible dancer profile.
- Off or not loaded: visibility loading or failed skips the hide step without waiting; no switch.

## Do NOT touch
EventCalendar.tsx and calendar files, the shared dialog component, supabase/**, migrations, workflows, scripts/**, .env*.

## Done when
Each of D1 to D8 has a test or a stated reason; PR body has a TAP TABLE (button | destination) and what was NOT verified; 390x844 and 320x844 screenshots of each step in the PR; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
