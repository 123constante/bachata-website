# Handover: flagclean-c2-people-chips

Done: removed the `peopleChips` switch (`VITE_ENABLE_PEOPLE_CHIPS`). The ON path is now the only path.
Files: src/lib/featureFlags.ts (key removed), PeopleChips.tsx (guard + comment removed), peopleChips.test.tsx (OFF test and flag setup removed), communityPage.test.tsx (flag key removed).
Skipped: Vercel env var (orchestrator removes after merge). `.env.example` had no entry.
Verified: vitest people-directory + community-page 64 passed; tsc --noEmit 0 errors.
Not verified: lint chain / pre-ship, browser walk (no render change).
