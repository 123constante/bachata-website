# Handover: flag cleanup D2 (hubOrganiserCard)

Done: removed `flags.hubOrganiserCard` / `VITE_ENABLE_HUB_ORGANISER_CARD`. Files: src/lib/featureFlags.ts, src/modules/person-page/reads.ts (always fetch organisers; snapshot always carries `organisers`, type left optional because other code builds snapshots without it), hub/model.ts (comment), hub/__tests__/hubOrganiserCard.test.tsx (OFF test deleted, flag setup removed).
Vercel env var NOT touched (orchestrator removes after merge).
Checks: vitest src/modules/person-page 1118 passed; tsc --noEmit: 0 errors; check:mojibake run.
Not verified: pre-ship, browser walk (no screen change), PR not opened (gh unavailable by rule; owner/orchestrator to open from the branch).
