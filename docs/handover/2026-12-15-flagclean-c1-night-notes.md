# Handover: flagclean C1, remove `nightNotes` switch

Done: removed `flags.nightNotes` (VITE_ENABLE_NIGHT_NOTES) from src/lib/featureFlags.ts; BentoPage.tsx `nightNotesOn` now `state === 'ready' && !isEnded && !pageModel.page.isPaused` (ON path unchanged); NightNotes.test.tsx wiring tests updated. Grep of src/app/scripts: no other readers; no .env.example entry.
Skipped: Vercel env var untouched (orchestrator removes after merge). Browser walk not done.
Verified: NightNotes.test.tsx 13/13 pass; tsc run on branch: 0 errors in branch files; check:mojibake clean.
Not verified: full `npm run lint` / `pre-ship`, 390x844 walk, prod-shaped data (no behaviour change on ON path).
