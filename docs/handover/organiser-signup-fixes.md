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

## Left (owner)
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

**Needs a follow-up (not in this PR):** the server refuses the About-you Save for self sign-ups (`not_claimant`). It needs an admin-repo change. An edited name or photo is still saved; phone and email are not.

Outside the brief's file list: `claim-link/AboutYouScreen.tsx`. Its remove (x) button does nothing on an already saved photo, because the server cannot clear a photo.

Test changes: `selfSignup.test.tsx` asserted the step label that the brief removes. The `EmailCodeProof.tsx` checksum in `Door.test.tsx` is re-pinned for the opt-in `autoSend`.

## Verified on real data
- Shapes surveyed: read-only counts of dancer_profiles name/photo/phone blanks and self-serve organiser pages (status, active, slug); live definitions of the onboard and save functions; 4 self-serve owners, 0 pass the claimant check.
- Checks run: tsc on 038cf08 with 0 errors; vitest for src/modules/organiser and src/lib; check-knip; check:mojibake; build; browser walk at 390x844 and 320x844 with mocked Supabase responses. lint: the failing links also fail on main.
- NOT verified: no real sign-up, email send or save against production; full unit suite (timed out locally, left to CI); e2e; CI results.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways overflow
- Walked: email, code, who, event, social, result, About you, done (dev server, mocked data)
- Not verified: real phone, Finish-profile return path, preview deploy

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiD8DCaD5xNFcJYjDEp
````
