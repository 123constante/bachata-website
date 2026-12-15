# Handover dancer-restore W5a (styles grouped by family)

Done: shared `styleFamilies` + `StylesBox` in `restore/DancerCards.tsx` (Bachata, Salsa, Other dances, Skills); teacher page now Teacher box (Years teaching) + separate Styles box; month label letterSpacing .5px; tests table-driven on prod shapes.
Left: PR body (gh pr create is refused in this worker; open from branch claude/dancer-restore-w5a); phone walk at 390x844 not done.
Checks: vitest src/modules/person-page 1115 pass; typecheck, dancer-area-isolation, knip (565 = baseline), mojibake pass. `npm run lint`: 5 links red (no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid), all red on main too, none in touched files.
- W5a-fix done: styleFamilies uses own-key lookup and word-bounded bachata/salsa prefixes; 3 table rows added. tsc (tsconfig.app.json): 0 errors in person-page files.
