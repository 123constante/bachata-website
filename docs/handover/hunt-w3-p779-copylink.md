# P779 handover: one tap, one manager link

Code commit: 683cffde2aedf830f1138912f7c35b111995f882 (tsc run on it: 0 errors in branch files).

## PR: not opened
`gh pr create` was refused (GraphQL is not available in this session) and the task forbids `gh api`.
Open it from `claude/hunt-w3-p779-copylink` into `main`.
Title: `fix(team): the copy-this-link line stays until a copy works (P779)`

No preview URL: api.vercel.com is blocked by this session's network policy. Add it to the body once the PR exists.
No CI checks seen (no PR).

## PR body
## Summary
P779: on Team > Add someone, a `Copy this link: <url>` line (shown when the clipboard refuses) now stays until the next copy that works. Before, the next tap cleared it, and a timer left over from an earlier "Link copied" could also wipe it.

**Differs from the brief:** the one-tap guard the brief asks for is already on `main` (#3754), as the `minting` ref. No second `copying` ref was added, and no `mint.isPending` check (the ref covers the whole pending time). There is also no stored-`url` reuse path in this file. The existing `hunt_w3_b89_fixed` test already passed with a 200 ms mint; it now keeps that delay. Its earlier red on `main` was not reproduced here.

Tests: second WhatsApp tap after a redraw while the link is still being made; refused clipboard line stays (failed on the unfixed code). `teamR2Screens` 13/13, three runs.

## Verified on real data
- Shapes surveyed: none in the database; no read, write or schema changes. Shapes covered in tests and walk: clipboard works, clipboard refuses, mint fails after a refusal, 200 ms mint.
- Checks run: full test:unit (18 failures in 6 files this branch does not touch: contract tests, integrityCouldNotRun, photoAiCheck), tsc (0 errors), check-knip, check:dancer-area-isolation, check:mojibake, /code-review (one nit, not an issue: announce() already clears before setting), browser walk.
- NOT verified: the 18 unit failures were not re-run on main; pre-ship not run; CI results; no real backend.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: /account/p3/you/team/add with a faked backend: double tap on Copy link made one link, the refused-clipboard line stayed after 3.5 s, no sideways scroll.
- Not verified: a real phone, the Vercel preview, the old /account/o surface in a browser (the line is screen-reader only there, unchanged).


https://claude.ai/code/session_01WoGkiAw89rSSDfkWQHJJb5
