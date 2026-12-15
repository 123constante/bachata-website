# Handover: flag cleanup C3 profileMatchAsk

- Files: src/lib/featureFlags.ts (key removed), src/modules/dancer-app/screens/home/MatchAskCard.tsx (ON path only), __tests__/MatchAskCard.test.tsx (flag mock + "flag off" test removed).
- Switch removed: profileMatchAsk / VITE_ENABLE_PROFILE_MATCH_ASK. Not in .env.example. Vercel env untouched (orchestrator removes).
- Verified: MatchAskCard tests 5/5; tsc -p tsconfig.app.json: 0 errors in touched files.
- Not verified: lint chain / pre-ship, browser walk (no UI change).
