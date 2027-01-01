# Handover: signup-door-web (ticket dt_c1c745aad176)

PR #4023 (opened by the bot). Its body could not be edited from this session (no gh api), so its lines still say TO FILL: paste the block below into it.
tsc run on the final code commit: 0 errors in branch files.
To turn on: set VITE_ENABLE_SIGNUP_DOOR=true in Vercel and redeploy.

## Summary
Every send that can create an account now carries `options.data.signup_door`. Switch `VITE_ENABLE_SIGNUP_DOOR`, default OFF (expiry 2027-01-15). No screen changes.

Not mapped: `/add-course` (CoursePage) has no name in the agreed list, so its new accounts carry no label. `organiser_public_claim` is in the list but no send uses it: the public claim card only proves existing accounts, and a signed-out visitor there goes to /auth (`auth_page`).

## Verified on real data
- Shapes surveyed: production auth.users, read-only counts: 314 confirmed (1 with empty metadata), 4 unconfirmed (2 empty), none with signup_door yet.
- Checks run: tsc (0 errors in branch files; app/routes "+types" errors need typegen), unit suite (50339 passed, 17 failed in 5 files this branch does not touch: database contract tests and integrityCouldNotRun), build, knip, mojibake, flag expiry, dancer-area isolation. npm run lint: 7 of 40 links red, the same 7 red on a clean main. No database function updates auth.users metadata; the app's updateUser calls change email only. One independent read-only review: no defects.
- NOT verified: production's GoTrue version; a real account end to end (none created); admin-repo edge functions; CI job results (this session cannot read them). From supabase/auth master source, not run here: a new account gets `data` at send time, before the code is typed; a confirmed account ignores it; an unconfirmed account with an email identity is not updated, so the first door stays and survives the emailed link. An unconfirmed account with no email identity has its metadata replaced by that send's data.

## Phone QA
- Sizes checked: 390x844 on /auth (switch on and off).
- Walked: local dev server with the sign-in doors switch on, the code request intercepted in the browser: on sent {"signup_door":"auth_page"}, off sent {}; no sideways overflow.
- Not verified: the other doors in a browser (covered by tests), 320 width (no screen change), a preview URL.

## Build rules
1 n/a (no save changed; the one-send-per-email guard is untouched). 2, 3, 4 n/a. 5: signupDoor.source.test.ts (every sender and caller). 6: signupDoor.test.tsx "no signal"; typed input handling untouched. 7: signupDoor.source.test.ts goes red for no door, door only in a comment, options built elsewhere, code box without door. It does not catch a send through an aliased or destructured signInWithOtp.

Changed tests: the EmailCodeProof checksum in Door.test.tsx (the brief requires the edit); two tests used made-up surface names ('t', 'going_popup') that the new door type rejects.
