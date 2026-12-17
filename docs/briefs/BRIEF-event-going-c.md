# BRIEF: event page "going" saves itself after sign-in or new profile (job C of 3)

Brief-version: 2
Branch: claude/event-going-c from claude/event-going (jobs A + B already merged there)
Lane: careful, Opus. Stored data, no undo.
Size: 5 files, 350 lines
Design: docs/design/event-going-mockup.html.md (no new screens; this job adds no visible control)

Feature notes: `docs/design/event-going-feature.md` on branch brief/event-going.

Do not open a PR. Push the branch only.

## What main lacks
- a signed-out tap on the Going box's sign-in button is forgotten: after sign-in the dancer must tap again -- grep: goingIntent

## Files
- src/modules/going/goingIntent.ts (new: the stored intent and its rules)
- src/modules/event-page/bento/blocks/RsvpBlock.tsx (write the intent on the tap; run the save through the existing going hook)
- src/components/AuthPromptModal.tsx only if needed to clear the intent on "Continue browsing" (shared component: pass a callback, other callers unchanged)
- src/modules/event-page/bento/blocks/EveryoneGrid.tsx (knip only)
- src/modules/going/__tests__/goingIntent.test.ts (new; all 11 cases; a .tsx name is fine)

Clear-on-sign-out lives inside goingIntent.ts (its own auth listener), so no other file changes.

## What to build (owner clicked 2026-12-17)
After sign-in, going saves by itself, only if the dancer profile is complete. A new account: it saves once the profile is complete. Use the existing save (`set_my_going_v1` through the existing hook). No database change, no switch, no undo.

## What can go wrong: write one test for each
1. Saves without a tap (shared or bookmarked link): the intent is stored on the device only by the tap on "Sign in to say you're going", never read from the URL.
2. Old intent fires days later or for the next person on the phone: expires after 30 minutes (2 hours for a new account, line 5); cleared on sign-out and on "Continue browsing".
3. Saves the wrong night: intent holds event + night id; a date switch or another event page never changes it; save only for that night.
4. Saves twice or gets lost: one hook, save only after a FRESH profile check, one in flight; intent removed only on success or a final refusal.
5. Profile unfinished or missing after sign-in (every new account): intent kept, "Finish your profile" / "Set up my profile" shows; saved once when the profile is complete and that night is open. Intent is tied to the first account that signs in; its expiry for this path is 2 hours.
6. Night ended, cancelled or paused in between: no save, the box shows that state.
7. Already going: no command sent, box shows "You're going".
8. Save refused or offline: "Couldn't save" + "I'm going" button stays; no silent retry.
9. Guest session or sign-in abandoned: nothing saved.
10. Storage blocked, or email link opened in another browser: no auto-save, "I'm going" button works as normal.
11. Sign-in returns to a different page: nothing saved until that night's page is open before the intent expires.

Note that sign-in may return on another subdomain (event subdomains, www): check where the sign-in flow actually lands and say in your notes whether the stored intent survives it. Do not put the intent in a URL or a shared cookie to force it.

## Also fix (CI "Knip Guard" is red on the base branch)
`node scripts/check-knip.mjs` must pass with the baseline unchanged. New unused exports from job B: `EVERYONE_GRID_LIMIT` (EveryoneGrid.tsx) and `BoxSkeleton`, `Face`, `MUTED`, `GridOpen` (RsvpBlock.tsx). Remove the `export` keyword or the dead code; keep behaviour.

## Done when
- the 11 cases above each have a passing test
- `npx tsc --noEmit`, the tests you touched and `node scripts/check-knip.mjs` pass
- screenshots are not required; say what you did not verify

## Inventory first
Write INVENTORY.md in your handover notes: every state of the Going box and every sign-in return path, file:line cited, GAPs listed. End with a coverage count.
