Branch: claude/dashboard-look-teacher-dj
Size: 4 files, ~220 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Teacher and DJ dashboards new white look, behind a switch, OFF (restyle only, no number yet)

Owner: "build this" (2026-12-02) after picking "Smaller" in /critique: PR 1 is the restyle only. Real upcoming count is a LATER PR (the public hook `useProfileProgramAppearances` hides drafts and caps at 35, so it is not used here). Read `.claude/rules/dashboard-look.md` first (one job per screen, one big button, plain white light-only). Contract: `docs/design/organiser-look-arc.md` (on branch `brief/organiser-look-arc`) for tokens. Work on a NEW branch from `main`. NEVER run `gh api`. Finished example of adding a switch: `organiserLookYou` in `src/lib/featureFlags.ts:158`. LOOK ONLY: no save, read, RPC or route changes. Flag off = byte-identical markup and behaviour.

## What main lacks
- No switch for these two dashboards. -- grep: dashboardLookTeacherDj
- `src/components/profile/TeacherDashboard.tsx` and `DJDashboard.tsx` show a hardcoded "Classes: 0" / "Upcoming gigs: 0" and five dark tabs (Overview, Operations, Content, Contact, FAQ). Both are mounted at `ProfileEntryRouter.tsx:149-150` with no props. -- src/components/profile/TeacherDashboard.tsx

## Files
1. EDIT `src/lib/featureFlags.ts`: add `dashboardLookTeacherDj: import.meta.env.VITE_ENABLE_DASHBOARD_LOOK_TEACHER_DJ === 'true'` next to `organiserLookYou`, one-line comment (OFF = dashboards exactly as today).
2. NEW `src/components/profile/ProfileDashboardLook.tsx`: one shared presentational component. Props: `{ title: string; line: string; primary: { label: string; to: string }; links: Array<{ label: string; to: string }> }`. Renders: white page, heading, ONE short line, ONE orange full-width button 52px tall (#f0703a, dark text, 12px radius) that navigates with `useNavigate`, then the quiet text links in a list (each 44px min tap height, explicit px). No number, no count, no fake zeros anywhere. Font Outfit, 28px between blocks, 20px card padding, 1px #e4dbd2 borders, no shadows, light only (no `dark:` classes).
3. EDIT `TeacherDashboard.tsx` and `DJDashboard.tsx`: when `flags.dashboardLookTeacherDj` return `<ProfileDashboardLook .../>`, else the existing JSX untouched (move nothing; early return at the top of the component after the hooks).
   - Teacher: title "Your classes", line "Add a class so dancers can find you.", primary "Add Class" -> `/create-event`. Links, each exactly once: "Manage Classes" -> `classesPath` (city path), "Manage Calendar" -> `classesPath`, "Update Availability" -> `classesPath`, "Update Profile" -> `/profile` (this covers the old Media, Contact and Booking cards, which all went to `/profile`), "Add FAQ" -> `/profile`.
   - DJ: title "Your gigs", line "Add a gig so dancers can find you.", primary "Add Gig" -> `/create-event`. Links: "Manage Events" -> `partiesPath`, "Manage Mixes" -> `/djs`, "Update Visibility" -> `/djs`, "Update Profile" -> `/profile`, "Add FAQ" -> `/profile`.
   - Labels come from `DASHBOARD_LABELS` in `src/modules/profile/dashboardLabels.ts` where one exists. Every old control target must still be reachable (list them in the test).
4. NEW `src/components/profile/__tests__/ProfileDashboardLook.test.tsx`: TESTS FIRST. Flag off: both dashboards render the old tabs ("Overview" present, snapshot-equal to main). Flag on: no tabs, no text matching /: 0/, exactly one primary button, every link above present with the right target (mock `useNavigate`, assert the path on click), city path used for classes/parties.

## Must hold
`/create-event` stays the Add target for now (a later PR checks it suits teachers). Tap targets >= 44px in explicit px. No raw non-ASCII punctuation in JSX (HTML entities). The dashboard switch rows for Teacher/DJ are untouched.

## Do not touch
supabase/**, workflows, scripts/**, .env*, organiser files, `ProfileEntryRouter.tsx`, the hook `useProfileProgramAppearances`, other dashboards.

## Done when
Tests written first and seen red; then `npx vitest run src/components/profile` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. PR body from template with a "Verified on real data" block and an honest "Not verified" (the orchestrator walks real teacher and DJ accounts at 390x844: upcoming, past-only, none). Final commit subject ends `[worker-done <ticket>]`. Title `feat(dashboards): Teacher and DJ white look (flag VITE_ENABLE_DASHBOARD_LOOK_TEACHER_DJ off)`.
