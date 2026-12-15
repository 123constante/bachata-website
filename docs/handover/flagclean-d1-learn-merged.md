# Handover: flag cleanup D1, learnMerged (dt_030109c9185b)

Files: src/lib/featureFlags.ts, src/pages/seo/LearnBachataLondon.tsx, src/pages/seo/BachataInLondon.tsx (comment), src/pages/__tests__/classesSoleOwner.test.tsx.
Switch removed: `flags.learnMerged` (VITE_ENABLE_LEARN_MERGED). ON path kept as-is; OFF section, OFF FAQS array and OFF JSON-LD source deleted. `.env.example` did not list it.
Vercel env var NOT touched (orchestrator removes after merge).
Tests: vitest src/pages + src/lib: 148 files, 3158 passed. check:mojibake clean. tsc: 0 errors in branch files.
Not verified: browser walk at 390x844, npm run pre-ship, full lint chain, PR checks (no gh available to open PR).
D1b: removed the missed OFF block and learnMerged flagState from tests/siteStructureS3a.test.tsx; 6 tests pass, tsc 0 errors in file, mojibake clean.
