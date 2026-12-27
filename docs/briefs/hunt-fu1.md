Branch: claude/hunt-fu1
Size: 6 files, 90 lines
Brief-version: 2

# WEBSITE: three follow-ups from the 2026-12-26 bug hunt reviews

1. **Invite double tap (B89).** `copy` in `AddSomeoneR2.tsx` guards with `mint.isPending`, which only updates on redraw. Two taps before one redraw mint 3 links, not 2, and use up one of the 10 waiting links. The `teamR2Screens` test `hunt_w3_b89_fixed` is flaky in CI for this reason. Fix: `const copying = useRef(false)`; `onSettled: () => { copying.current = false; }` on the `mint` mutation; in `copy`, `if (mint.isPending || copying.current) return; copying.current = true;`. Check `whatsapp` for the same gap. Details: `docs/handover/hunt-w3-organiser.md`.
2. **Raffle door stale reply.** `check()` in `src/pages/RaffleDoor.tsx` has no sequence guard. It re-runs on a sign-in change, so an older reply (other account) can land after a newer one and overwrite it. Only the latest check may set the view. A check must not overwrite a newer admit result either.
3. **Raffle entry wording.** The limit is 20 per hour, so "Try again in a few minutes" is wrong. In `RaffleEntryDialog.tsx` use "Try again later" in both strings.

## What main lacks
- added: double-tap guard -- grep: copying.current in src/modules/organiser/team/AddSomeoneR2.tsx
- changed: wording -- grep: Try again later in src/modules/event-page/bento/modals/RaffleEntryDialog.tsx

## Files
- `src/modules/organiser/team/AddSomeoneR2.tsx`
- `src/modules/organiser/team/__tests__/teamR2Screens.test.tsx` (find the real path)
- `src/pages/RaffleDoor.tsx`
- `src/pages/__tests__/RaffleDoor.test.tsx`
- `src/modules/event-page/bento/modals/RaffleEntryDialog.tsx`
- its test that asserts the old words, if any

## Six situations
- Signed out: raffle door unchanged; invite not reachable.
- No signal: unchanged; existing error lines stay, typed input is kept.
- Reload or Back: unchanged.
- Second save: this is fix 1.
- Account type: fix 2, the view must match the account signed in now.
- Off or not loaded: unchanged.

## Checklist
Done when:
- A test for fix 1 (redraw delayed, double tap makes one link per tap pair) and fix 2 (older reply resolves last) fails before the fix and passes after.
- No layout change. Only the two wording strings change.
- `npm run test:unit`, lint and typecheck (tests included) pass.
- Push once. Never merge, approve or deploy. Never run `gh api`; read this brief with `git fetch` and `git show`.
