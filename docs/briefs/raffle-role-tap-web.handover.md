# Handover: raffle role tap (web)

Done: flag `raffleRoleTap` (off), role-tap block in RaffleEntryDialog "You're in!" screen, `role_not_fit` refusal (model.ts, pickCopy.ts, pickModel.ts, RaffleWin.tsx), tests.
Left: owner phone check with `VITE_ENABLE_RAFFLE_ROLE_TAP=true` on a preview; flag stays off.
tsc run on HEAD: 0 errors in branch files (2 pre-existing errors in untouched files: app/routes/raffle-win.tsx, PhotoStep.tsx).
