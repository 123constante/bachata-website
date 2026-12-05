# Winners wall /raffles handover
Done: flag raffleWinnersWallPage (off), parser+hook (src/lib/raffleWinnersWall.ts), RaffleWinnersWall.tsx (inline styles), mount in RaffleRedesignA after medals, 17 tests (red-then-green shown on the slug-link rule).
Gaps: RPC contract has no profile id, so emitProfileView is not called (WinnerMedal does not either). Profile route reused: /dancers/:slug. INVENTORY file not written (body-only per 5-file limit).
Not verified: prod RPC (mocked rows only), 390x844 browser walk, scroll-restore on Back beyond query cache (staleTime 60s, refetchOnMount false).
