# Brief: fix2 for PR #3076 (home one card, flag off): match the frozen drawing exactly

Branch: claude/home-one-card
Size: 2 files, 40 lines
Lane: normal (CSS only). Builder: Sonnet.

Step 0 INVENTORY.md first: re-read `docs/briefs/home-one-card-INVENTORY.md` on the branch; coverage count unchanged (no new fields or states).

Work on the existing branch claude/home-one-card. Read the frozen drawing: `git fetch origin brief/home-one-card && git show FETCH_HEAD:docs/design/home-one-card-mockup.json` (key `html`) and the spec files `docs/briefs/home-one-card-spec-*.json` there. Never run `gh api`.
Owner click 2026-12-12: "Match drawing exactly". The reviewer (Opus) found these differences between the live one-card look and the drawing. Fix ALL, only under the one-card flag-on selectors (`.stubs.one`, `.stub.one`, `.stubs.ghost.one`); the flag-off/old look and the old multi-ticket stubs must stay byte-identical:
1. Loading card (`.stubs.ghost.one`): drawing has a SOLID black frame (not dashed grey), NO bars (remove the four bars in the one-card ghost in `PosterStubs.tsx` ~113-118 when one-card is on; flag off unchanged), fill #e3dac8 for the square, bar corner radius n/a once removed. Check `loading.png` and `home-one-card-spec-loading.json`.
2. Card corner radius 6px (live 4px), shadow 4px offset (live 5px), text column padding 12px (live 14px): apply on `.stub.one` and `.stubs.one` only. Take exact values from the spec json computed styles.
3. Update `poster/__tests__/PosterStubsOneCard.test.tsx` for the bar removal. CI runs vitest.
Change nothing else. Push to the same branch/PR #3076.
