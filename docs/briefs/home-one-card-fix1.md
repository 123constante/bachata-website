# Brief: fix review FAIL on PR #3076 (home one card, flag off)

Branch: claude/home-one-card
Size: 2 files, 30 lines
Lane: normal (CSS + one JSX placement). Builder: Sonnet.

Step 0 INVENTORY.md first: re-read `docs/briefs/home-one-card-INVENTORY.md` on the branch; coverage count unchanged (no new fields, buttons or states).

Work on the existing branch claude/home-one-card (head e5e96593a). Read the brief with `git fetch origin brief/home-one-card && git show FETCH_HEAD:docs/briefs/home-one-card.md`; never run `gh api`. Mockup is frozen: `docs/design/home-one-card-mockup.json`.

Independent reviewer (Opus) found these. Fix all, flag-on look only (flag off = old look, byte-identical):
1. Loading ghost placeholder in `poster/posterStubs.css` (`.stubs.ghost .qph`, ~line 36) is 124x124 and spills 14px over the 132px QR column's dashed line; ghost card is ~14px taller than the real card. For the ONE-CARD ghost only add `.dancer-app[data-look="poster"] .stubs.ghost.one .qph{width:110px;height:110px;background:var(--b-tint);border:0}` (mockup: solid 110px square, no hatch, no dashed border).
2. Ghost bars: mockup bars are 14px tall (`.bar0` ~line 37 is 12px; the `.stubs.ghost.one .bar0` rule only sets margin). Add `height:14px` to `.stubs.ghost.one .bar0`.
3. `.fan` selector at ~line 39 is unscoped: prefix it with `.dancer-app[data-look="poster"]` like the rest.
4. In `poster/PosterStubs.tsx` (~line 182) with several tickets "You're booked." renders below the "Show all N tickets" button. The mockup puts it directly under the card stack, above that button. Move it.
Do not change anything else. Update the unit test file `poster/__tests__/PosterStubsOneCard.test.tsx` for the new order (booked before the Show-all button). Do not run vitest locally if it cannot run; CI runs it.
Push the fix to the same branch/PR #3076.
