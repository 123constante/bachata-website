# Handover: flagclean C5 raffleDoorTime
- Files: src/lib/featureFlags.ts, src/pages/RaffleDoor.tsx, src/pages/__tests__/RaffleDoor.time.test.tsx, src/pages/__tests__/RaffleDoor.test.tsx
- Switch removed: `raffleDoorTime` (VITE_ENABLE_RAFFLE_DOOR_TIME). ON copy ("Used today at 20:00.") is now the only path. Vercel env var untouched (orchestrator removes after merge).
- Tests: RaffleDoor suite 26/26 pass; check:mojibake clean; tsc (tsconfig.app.json) 0 errors in touched files.
- Not verified: browser walk at 390x844, full npm run lint / pre-ship, CI.
