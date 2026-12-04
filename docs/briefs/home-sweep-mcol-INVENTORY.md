# INVENTORY: home-sweep-mcol

State touched: right column `hm-look-mcol` of `LookRow` (flag homeFestivalRows on and off).

- Location: `src/modules/home-map/cards/cards.tsx:498`; style `src/modules/home-map/homeMap.css:503` (`.hm-look .hm-look-mcol` already sets `justify-content: center`).
- Field read: none (all from MapEvent).
- New behaviour: identical; the Tailwind `justify-center` was a no-op.
- GAPs: none.

Coverage: 2 states (flag on, flag off), 2 covered by existing home-map tests (no class asserted).
