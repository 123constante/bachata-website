# Brief: cleanup, drop a no-op class in the feed row right column

Size: 1-2 files, ~3 lines
Repo: Website. Branch: feat/home-sweep-mcol. Flag: none changed. Model: sonnet. Cleanup only, behaviour identical, no data, no migrations.
Design reference: no visual change; same look as the live feed row (mockup https://claude.ai/artifact/9ubUVpZ1qwgHhESvE2d8LP unchanged). DESIGN-REGISTRY: home feed row.

## Change (src/modules/home-map/cards/cards.tsx, `LookRow`, ~line 498)
`<span className={cn('hm-look-mcol', flags.homeFestivalRows && 'justify-center')} data-feed-right="">` -> `<span className="hm-look-mcol" data-feed-right="">`.
Why: `.hm-look .hm-look-mcol` in homeMap.css already sets `justify-content: center`, so the Tailwind class does nothing. Proof: `grep -n "hm-look-mcol" src/modules/home-map/homeMap.css`.
Remove the `cn` import only if nothing else in the file uses it (grep first). If a test asserts the `justify-center` class, update it. Nothing else changes.

## Done when
vitest home-map passes, `tsc --noEmit` 0, lint green. PR body: "Removed: 0 files, ~1 line", the grep proof, and "Verified on real data: n/a, class was a no-op; Not verified: live look (lead compares a before/after row at 390x844)".
