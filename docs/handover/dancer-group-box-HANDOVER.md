# Handover: dancer group box S2
Done: switch `VITE_ENABLE_DANCER_RATE_AND_GROUP` (default OFF), `joined` / `chatExists` parsing, group box (tag, big line, seven blocks, count, confetti, one-city wording), CSS, 16 new tests (68 in file, 162 in nights/ all green), eslint clean on touched files, mojibake check clean, typecheck: 0 errors in touched files (tsconfig.app.json).
Not done / not verified: no browser walk at 390x844, no prod shape survey (Supabase not queried), no PR opened (gh not allowed in this run), full CI chain and `pre-ship` not run, `/code-review` not run.
Next: open PR from `claude/dancer-group-box-s2`, walk 390x844 with the switch on, set the Vercel env var when approved.
