# Brief: cleanup, drop a no-op class in the feed row right column

Size: 2 files, 4 lines
Repo: Website. Branch: feat/home-sweep-mcol. Flag: none changed. Model: sonnet. Cleanup only, behaviour identical, no data, no migrations.
Design reference: no visual change; same look as the live feed row (mockup https://claude.ai/artifact/9ubUVpZ1qwgHhESvE2d8LP unchanged). DESIGN-REGISTRY: home feed row.

## Step 0: INVENTORY.md first
Before any code write INVENTORY.md in the PR (docs/briefs/home-sweep-mcol-INVENTORY.md): the one state this touches (right column `hm-look-mcol` of `LookRow`, flag homeFestivalRows on and off), its current file:line in cards.tsx and homeMap.css, the field it reads (none; all from MapEvent), the new behaviour (identical), GAPs (none expected). End with a coverage count "N states, N covered by a test".

## Change (src/modules/home-map/cards/cards.tsx, `LookRow`, ~line 498)
`<span className={cn('hm-look-mcol', flags.homeFestivalRows && 'justify-center')} data-feed-right="">` -> `<span className="hm-look-mcol" data-feed-right="">`.
Why: `.hm-look .hm-look-mcol` in homeMap.css already sets `justify-content: center`, so the Tailwind class does nothing. Proof: `grep -n "hm-look-mcol" src/modules/home-map/homeMap.css`.
Remove the `cn` import only if nothing else in the file uses it (grep first). If a test asserts the `justify-center` class, update it. Nothing else changes.

## Done when
vitest home-map passes, `tsc --noEmit` 0, lint green. PR body: "Removed: 0 files, ~1 line", the grep proof, and "Verified on real data: n/a, class was a no-op; Not verified: live look (lead compares a before/after row at 390x844)".
