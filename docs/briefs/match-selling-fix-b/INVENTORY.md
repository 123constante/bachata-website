# match-selling-fix-b inventory

File: `src/modules/organiser/p3/events/raffle/RaffleSheet.tsx`. Test: `events/raffle/__tests__/raffleSelling.test.tsx` ("spec look" case).

| # | Item | Where | Test | Coverage |
|---|------|-------|------|----------|
| 1 | Step labels centred (`textAlign: 'center'` on `MatchSteps` `<li>`) | RaffleSheet.tsx ~L140 | spec look: 4 steps centred | 4/4 steps |
| 2 | INK literal `rgb(29, 10, 3)` (button, chips, step bars, hero number + "entered") | RaffleSheet.tsx L124-125, hero ~L201 | spec look: hero, steps, main button, selected chip | 4 surfaces |
| 3 | "0 entered" investigation, no code change | raffleApi.ts L14-18, raffleModel.ts L74, RaffleParts.tsx L157, raffleModel.ts L116-120 | none (no fix) | n/a |

Sheet title colour lives in shared `screens/Sheet.tsx`: out of scope (3-file cap), not changed.
