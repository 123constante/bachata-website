## Verified on real data
- Shapes surveyed: CSS only, no data read or written; 8 chat/rate row states listed in docs/handover/home-quiet-align-INVENTORY.md
- Checks run: tsc --noEmit (0 errors), check:mojibake, check-dancer-area-isolation
- NOT verified: lint chain, unit/e2e suites, pre-ship, PR check-script bodies (no PR could be opened from this worker)
## Phone QA
- Sizes checked: 390x844 not walked
- Walked: nothing; CSS edit applied per brief (14px 16px 0 on .pq, 14px top on .rl:has(>.rq))
- Not verified: live spacing vs Look D mockup, flag-on render, Vercel preview URL
