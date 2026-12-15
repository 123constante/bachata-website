# Nights poster W2 wire: handover (dt_3fff8312fab5)

Branch `claude/nights-poster-wire`. Code head 9f5f89f. tsc run on 9f5f89f: 0 errors in branch files.

**PR not opened.** The worker brief forbids `gh api`, and `gh pr create` (GraphQL) is refused in this sandbox. Owner: open the PR from the branch with the title below and paste the body.

Title: `feat(dancer-app): Nights poster card mounted (flag VITE_ENABLE_NIGHTS_POSTER_CARD off)`

Left / next: open the PR, confirm CI per job, add the Vercel preview URL (the Vercel API is blocked from the sandbox), and decide whether Home should also get the card (it does today, via the shared picker).

---- PR body ----

Mounts the W1 `PartyPosterCard` behind a new switch, `VITE_ENABLE_NIGHTS_POSTER_CARD` (default OFF; it also needs `VITE_ENABLE_PARTY_WEEK`). Brief: `docs/briefs/BRIEF-nights-poster-W2-wire.md` (branch `brief/nights-poster`).

## What changed
- `src/lib/featureFlags.ts`: `nightsPosterCard` next to `partyWeek`. `partyWeekApi.ts`: `NIGHTS_POSTER_CARD_ENABLED()` (requires `PARTY_WEEK_ENABLED()`).
- `PartyWeekPicker.tsx`: when the switch is on, renders `<PartyPosterCard>` instead of the old markup. All data logic is kept (join/leave, `sending` ref, busy, `weekMoved`, errors, cities, home city). Join uses the only active city, or else the dancer's home city, without asking. With no home city, a home city outside the active list, or a failed cities query, the card gets `cityPick` (the inline picker, with Try again). `away` lists the other joined nights (in/open) in date order. On an error the card and the chosen night stay, with the same message text. Confetti is not rendered in poster mode, because its CSS lives under `.pwk`.
- `NightsScreen.tsx` and `NightsOff.tsx`: no `Nights` ScreenTitle while the switch is on.
- Switch off = every file behaves as before. W1 files are untouched.
- Note: `PartyWeekPicker` is also mounted on Home (`where="home"`), so with the switch on Home shows the poster card too (FEATURE.md journey 7, "same card on Home"). No file under `screens/home` changed.

## Verified on real data
- Shapes surveyed: prod read-only counts. 298 dancers, 48 with no home city, 43 whose home city is not active, 1 active city (so today everyone joins the only city silently; the picker path is for when there are 2+ cities). party_chat_interest: 20 rows over 15 dates, at most 3 per city+date group, at most 12 nights per dancer (the multi-night `away` list is a real shape), 1 chat.
- Checks run: `npx vitest run src/modules/dancer-app/screens/nights` gave 9 files and 208 tests passed. The new `partyPosterWire.test.tsx` has 13 tests (switch on/off x NightsScreen/NightsOff; join sends home city + viewed date; second night keeps the first starred; 3-night "Saturday, Monday and Tuesday"; leave hidden when chat open; no-home and inactive-home city picker; cities failure retry; join error keeps the night; week moved). `npm run typecheck` and `npx tsc --noEmit -p .` gave 0 errors. `npm run check:mojibake`: OK. `node scripts/check-dancer-area-isolation.mjs`: OK. eslint on the touched files: clean. /code-review (low): no findings.
- NOT verified: a live preview URL (Vercel API is blocked from this sandbox, so needs owner: Vercel preview link); prod RPC replies for the joined count on a real signed-in dancer; PR CI checks (not visible from this worker).

## Phone QA
- Sizes checked: 390x844 (Playwright, dev server with the gig poster, party chat, party week and nights poster switches on, RPCs answered at the network layer in prod shapes).
- Walked: Nights tab not joined, then Count me in (`register_party_interest_v1` with the home city + tonight), then You're in with Leave Saturday, then Other nights, then another night showing "You're in for Thursday" + "Join Saturday too"; chat open (Open the chat, no Leave) and closed night; no home city with the city picker, then picking Manchester, then a join error ("Could not join. Try again." with the night kept). No horizontal scroll, no "Nights" title.
- Not verified: a real phone; Home tab with the switch on; reduced-motion.

INVENTORY coverage: FEATURE.md done sentences 2, 3, 5, 6, 7, 8 covered by tests; 1 and 4 covered by the walk at 390x844 (not pixel-diffed); 9 is W1 (`joinedLine`); 10 is n/a (nothing typed). Coverage: 9/10 covered, 1 n/a.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDi7tShbPPQxySix7i
