# HANDOVER: organiser ref links (website S2)
Flag `refLinks` / VITE_ENABLE_REF_LINKS, OFF. Helper `withRefCode` (dash/shareLinks.ts); hook `useP3RefLink` (data/useP3RefLink.ts): flag off returns before any query, so no RPC and no QueryClient needed.
Wired (live): r4/R4Home (next-night share), r4/R4HomeV2 (night links), r4/R4Night (share), v2/EditorV2 -> NightHub new `sheetLink` prop (Share sheet only; GuestRow keeps plain `shareLink`), screens/EventPage ShareRow (reached from P3Routes; viewer is a manager).
Not wired: you/YouScreen (page link, per scope change), DashView, TeamSheet/GuestRow/door invites.
Tests: dash/__tests__/refLinks.test.tsx (withRefCode table, hook flag off/on/42501, flag source). Full p3 suite: 290 files green.
Not verified: no phone walk, no real-data tagged link, no screen-level test per call site (hook tested instead), no `npm run lint` full chain / pre-ship, no PR created (gh pr unavailable here).
