Branch: claude/hunt-p761-guard
Size: 3 files, 90 lines
Brief-version: 2

# WEBSITE: hunt P761 the phone Back still drops sessions on a saved draft (stale leave guard)

#3706 made Back on a saved draft save everything. In a real browser the phone Back still leaves with nothing saved (live walk 2026-12-26: add a party, phone Back to My events, the draft has no programme; the Cancel button saves it).

Cause, in CreateStepsV2's leave-guard effect: before the draft is saved, step 2 pushes a `p3LeaveGuard` history entry and sets `guardOn.current = true`. Once the draft is created, `guardNow` turns false and the listener is removed, but `guardOn.current` stays true. The next phone Back only consumes that entry. On step 1 `savesOnBack` is true, but `guardOn.current` is still true, so no entry is pushed. The next phone Back goes to the previous route, the router unmounts the screen, and our `popstate` listener never runs.

Fix: decide whether to push from the history itself (is the current `window.history.state` our guard entry?), not from the ref alone, so the guard entry is on top whenever the guard is armed. `keepEditing` and `leaveNow` must keep working. Check the same effect in CreateFlow.tsx and apply the same fix there. Do not stack two guard entries.

## What main lacks
- changed: the guard is re-pushed when its entry was already used -- grep: p3LeaveGuard in src/modules/organiser/p3/new/CreateStepsV2.tsx

## Files
- `src/modules/organiser/p3/new/CreateStepsV2.tsx`
- `src/modules/organiser/p3/new/CreateFlow.tsx`
- `src/modules/organiser/p3/new/__tests__/kindKeep.test.tsx`

## Six situations
- Signed out: not reachable.
- No signal: unchanged; a save that fails keeps the typing and shows the existing state.
- Reload or Back: this is the fix. Phone Back on step 1 of a saved draft saves it all, then goes to My events.
- Second save: a second Back while saving is ignored; never two sends at once.
- Account type: unchanged.
- Off or not loaded: unchanged.

## Checklist
Done when:
- A new test drives real history (not only a dispatched PopStateEvent): arm the guard before the draft is created, create it, go back to step 1, then `history.back()` twice as needed; it fails before the fix and passes after it.
- No layout or wording change.
- `npm run test:unit`, lint and typecheck (tests included) pass.
- Push once. Never merge, approve or deploy. Never run `gh api`.
