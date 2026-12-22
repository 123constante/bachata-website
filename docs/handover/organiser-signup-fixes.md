# Handover: organiser sign-up fixes (P540, P542, P543, P544)

Branch `claude/organiser-signup-fixes`. Brief: `brief/organiser-signup-fixes`. Ticket dt_ad1d19df5b8a.
Inventory and root causes: `organiser-signup-fixes-inventory.md`.

## Done
- P540 name and photo prefilled, editable; a change is saved through `saveMyDancerProfile`.
- P542 one tap sends once. P543 "List your events", no step count. P544 two done-screen links.
- Tests: `self-signup/__tests__/signupFixes.test.tsx` (8 of 10 fail on main). `selfSignup.test.tsx`
  step-count assertions changed because the brief removes the label;
  `home/__tests__/Door.test.tsx` checksum of `EmailCodeProof.tsx` re-pinned for the opt-in `autoSend`.
- One file beyond the brief's list: `claim-link/AboutYouScreen.tsx` (the fields live there; the claim-link
  page passes no `saved`, so it behaves as before).

## Added later: a new email gets a sign-in code (ticket dt_4b3991422374)
- Brief `docs/briefs/BRIEF-organiser-signup-new-email.md`. `SelfSignupPage` now passes `createUser`; the new test in
  `signupFixes.test.tsx` failed before the fix. No screen change.
- Path after the code, read in code only: signed in, `DancerProfileGate` sends an unfinished profile (`no_profile` or
  `incomplete`) to `/finish-profile?returnTo=%2Fstart-organiser` (gated, so no Skip); saving returns to the who step.
  Unchanged by this fix.
- 99 tests passed (self-signup, EmailCodeProof, Door, accountSwapCallSites); tsc 0 errors; mojibake, knip, integrity ok.
  8 lint-chain links fail here and on a clean `main` checkout alike.
- Not verified: no real email or new account against production; no browser walk; preview not opened (this session cannot reach api.vercel.com); CI results not read.

## Left (owner)
- Paste the PR text below over the PR #3557 description (the session cannot edit it).
- GAP 1 in the inventory: admin-repo change so self sign-ups can save About you.

## Coverage (13 inventory rows)
4 problem rows fixed (2, 9, 11, 12), 2 rows lost the step label (3, 4), 6 unchanged and ok, 1 open GAP (row 10).

## Verified / Not verified
tsc run on 038cf08: 0 errors in branch files.

The session could not edit the PR #3557 description. Paste this over it:

````markdown
Organiser sign-up fixes: P540, P542, P543, P544. Brief: `brief/organiser-signup-fixes`. Root causes and GAPs: `docs/handover/organiser-signup-fixes-inventory.md`.

- P540: About you shows the saved first name and photo; a change is saved through `saveMyDancerProfile`.
- P542: one tap on "Email me a code" sends one code.
- P543: header "List your events"; the "Step n of 2" label is removed.
- P544: "See my page" opens the public page; "Go to organiser home" added.
- A new email on /start-organiser now gets a sign-in code (`createUser`). Before, an email with no account was refused.

**Needs a follow-up (not in this PR):** the server refuses the About-you Save for self sign-ups (`not_claimant`). It needs an admin-repo change. An edited name or photo is still saved; phone and email are not.

Outside the brief's file list: `claim-link/AboutYouScreen.tsx`. Its remove (x) button does nothing on an already saved photo, because the server cannot clear a photo.

Test changes: `selfSignup.test.tsx` asserted the step label that the brief removes. The `EmailCodeProof.tsx` checksum in `Door.test.tsx` is re-pinned for the opt-in `autoSend`.

## Verified on real data
- Shapes surveyed: read-only counts of dancer_profiles name/photo/phone blanks and self-serve organiser pages (status, active, slug); live definitions of the onboard and save functions; 4 self-serve owners, 0 pass the claimant check.
- Checks run: tsc on 038cf08 with 0 errors; vitest for src/modules/organiser and src/lib; check-knip; check:mojibake; build; browser walk at 390x844 and 320x844 with mocked Supabase responses. lint: the failing links also fail on main.
- NOT verified: no real sign-up, email send or save against production; new-account path after the code is checked by reading code only; full unit suite (timed out locally, left to CI); e2e; CI results.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways overflow
- Walked: email, code, who, event, social, result, About you, done (dev server, mocked data)
- Not verified: real phone, Finish-profile return path, preview deploy

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiD8DCaD5xNFcJYjDEp
````

## About you phone box (P566, ticket dt_8eb6b0702f2d)
- Brief `brief/organiser-signup-phone`. Inventory: the About you section of the inventory file.
- Done: shared `PhoneInput` (the theme tokens it needs are set on a wrapper); half-typed number blocks Save with a field
  error; server `invalid_phone` shows the same error; no remove x on a saved photo. Also found in the walk: the first tap
  on Save was lost (the box's "Looks short" line moved the button), fixed.
- Differs from the brief: screen tests are in a new file `aboutYouScreen.test.ts` (jsdom breaks a file read in the model test).
- Inventory GAP 1 above (self sign-ups refused `not_claimant`) is closed: the live `save_my_about_you_v1` now allows the page owner.
- Coverage (13 rows): 4 fixed (3, 5, 6, 10), 7 unchanged or ok, 2 open GAPs (9, 13).

### Verified / Not verified
- tsc run: 0 errors. vitest organiser, forms, profile: 618 files passed; new tests fail on the unfixed code. knip and mojibake ok.
- Browser walk 390x844 and 320x844 on `/claim/:token`, mocked Supabase: short number, server `invalid_phone`, country menu, no sideways spill.
- `check:bundle-budget` fails locally on three routes, with and without this change. `check:images` fails on files not touched here.
- Not verified: real phone, real save against production, `/start-organiser` browser walk, preview deploy, CI results.
- `/code-review low` on the code commit 35bc263: no findings. It merges cleanly with `main`.
- Not done: PR #3557 description not edited (this session cannot), preview URL not fetched (network blocks api.vercel.com).
  Add to the PR description: "About you: the phone box now takes UK numbers and says when a number is wrong (P566)."
