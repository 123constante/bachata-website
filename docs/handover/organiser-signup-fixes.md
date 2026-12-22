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
See the PR body.
