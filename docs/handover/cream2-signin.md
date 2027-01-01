# Handover: photo ask at sign-in (cream release 2)

Briefs: `docs/briefs/cream2-signin.md` and `cream2-signin-fix.md` on `brief/cream2-signin`. Branch `claude/cream2-signin`, PR #4015. Switch `signinPhotoAsk` (`VITE_ENABLE_SIGNIN_PHOTO_ASK`) is off by default.

The PR text, with the tap table, situations, build rules, checks and what is not verified, is `cream2-signin-pr-body.md`. The element list is `cream2-signin-inventory.md`.

## How it works
- `FaceUploader` tells `send` whether the background is off. Every sender calls `notePhotoBackground` before the address is used.
- `src/lib/signinPhotoAsk.ts` decides, called from `AuthCallback.tsx`, once per sign-in with its own mark (`photo_asked_v1:`).
- `/app/me/photo?ask=add|redo&return=&back=` shows the ask, `&step=photo` the photo step, `&step=tomorrow` the used-up screen.

## Waiting on the orchestrator
1. Isolation list: `src/modules/raffle-win/profile/PhotoStep.tsx` needs a `seams` line and a reason. The check is red until then.
2. Compare the three database functions with admin PR #3952. This session could not open the admin repo.
3. Put `cream2-signin-pr-body.md` into the PR: `gh` was off limits here.

## Known limits
- After an event on its own address, the old-photo sheet could still show in the same visit: the "seen" mark is kept per address. Raised by the reviewer, not reproduced.
- On a very slow connection the ask can add up to about 4 seconds to a sign-in, and as long again for a teacher.
- The repo's git hooks did not run here: `.githooks/*` are not executable in this clone.
