# Brief: New Switch sheet (bottom sheet, big profile cards, benefit cards) behind a new flag, off
Brief-version: 1
Branch: claude/switch-sheet-v2
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, ~350 lines max

## Goal
Owner said "build this" 2026-12-02 on mockup https://claude.ai/artifact/JQ9Lt8fUpjwe49V2X4muoL (v4, read it: it is the design). A brand-new look for the top-right "Switch profile" sheet, behind a NEW flag `switchSheetV2` (env VITE_ENABLE_SWITCH_SHEET_V2), OFF. Flag off = today's sheets byte-identical (ProfileSwitcherR4 and ClassicProfileSwitcher untouched). This PR is the SHEET ONLY. Mounting the button on the Teacher and DJ screens and the organiser Switch page is the NEXT PR (not here).

## Owner decisions (do not re-ask)
- Bottom sheet, plain white, LIGHT ONLY (also in the dancer app: the new sheet is white there too).
- One big card per profile: round avatar (photo, else initial), name, one status line "<Role> . <fact>", chevron. Role colours: Dancer #2f6bdc, Teacher #7a45c8, DJ #cf3b78, Organiser #e2792a, each with a pale tint (#eaf1fd #f2ebfb #fbeaf1 #fdf0e4).
- The current profile: 2px border in its role colour, tinted background, a "Showing" pill in the role colour (white text). Other cards: 1px neutral border, soft shadow.
- One tap on a card switches at once. No confirm step. Keep the existing leave-guard: if the page has unsaved typing, the same Discard sheet asks first (reuse exactly what ProfileSwitcherR4 does; typed input is never lost).
- Missing roles (not held) show under the cards as "Add a profile" benefit cards (dashed role-colour border, tint): Teacher "Get booked for classes", DJ "Get booked for nights", Organiser "Sell tickets online". Tap = same destination the old Add row / Coming soon path uses today (reuse the existing add flow; do not invent routes). No grey "Coming soon" rows.
- A HELD Teacher or DJ (my_roles_v1 active role) is a real card linking to AREA_PATHS.teacher / AREA_PATHS.dj, via the same leave-guard `pick(...)` as other rows. Use `heldTeacher` in switchR4Model.ts and add a sibling `heldDj` (pure, same rule). Read roles with fetchMyRoles / myRolesQueryKey ONLY when the flag is on. Roles loading or failed = no Teacher/DJ cards and no crash (never a blank sheet).
- "Your areas" and "Account settings" links are NOT in the new sheet.
- Status line v1 uses ONLY facts already loaded (no new queries): Dancer and Organiser show their role word; Teacher and DJ show "Teacher" / "DJ". Counts ("3 of 7 details", "2 events live") come in a follow-up; leave a clearly named `statusFact(side)` function returning undefined for now so the follow-up is one place.
- Tap targets >= 44px (explicit px, the site's html font is ~13.5px on phones), sheet respects safe-area bottom, Esc and backdrop close it, focus trapped/returned like the R4 sheet.

## Files
- src/lib/featureFlags.ts (flag `switchSheetV2`, 2-line comment)
- src/components/account/profiles/SwitchSheetV2.tsx (new: the sheet UI, props = the same `where`)
- src/components/account/profiles/switchR4Model.ts (add `heldDj`; add a pure `sheetCards(sides, roles, where)` returning the ordered card list: Dancer, Organiser(s), Teacher if held, DJ if held; and `missingRoles(...)` for the benefit cards)
- src/components/account/profiles/ProfileSwitcher.tsx (when flag on render SwitchSheetV2, else exactly today's line; keep ProfileSwitcherR4 and Classic untouched)
- src/components/account/profiles/__tests__/switchSheetV2.test.tsx (new)

## What to build
0. Write INVENTORY.md first (docs/design/switch-sheet-v2-INVENTORY.md), BEFORE drawing or building: every field, state, row and test id from the admin app (bachata-admin-11april: grep for the switcher / roles), the current Website (ProfileSwitcherR4.tsx, SwitcherSoonR4.tsx, ProfileSwitcher.tsx) and the public page, file:line cited, each marked keeps / changes / dropped, GAPs listed. End the doc and your report with a coverage count (items covered / items found). Reuse existing test ids where the element survives (profile-switcher-trigger etc).
1. Read ProfileSwitcherR4.tsx fully first: reuse its trigger button, portal, Escape handling, leave-guard `pick`, sign-in/side switching function, and the add-profile flows. Do not re-implement switching logic; only the presentation and card list are new. The trigger button text stays "Switch".
2. Write the test first, see it red: table-driven, flag on/off x shapes (dancer only; dancer+organiser; organiser only; + held teacher; + held DJ; held both; roles loading; roles failed; many organisers over the list) x asserts: current card has Showing pill and its role colour border; others are switch targets; held Teacher/DJ link to /account/t and the DJ path; not-held roles appear as benefit cards; no Coming soon text; no "Your areas" / "Account settings"; flag off renders today's markup (compare to the R4/classic render).
3. Run `npx vitest run src/components/account/profiles`, `npm run typecheck`, `npm run check:mojibake`. Use HTML entities for punctuation in JSX (&mdash; &middot; &rsaquo;), never raw Unicode.

Must hold: no new writes; flag off identical; typed input never lost (leave-guard); loading or failed reads never blank the sheet; light-only white sheet even in the dancer app.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, ProfileSwitcherR4.tsx, SwitcherSoonR4.tsx, AreaFrame.tsx, AccountShell.tsx, organiser/switch/index.tsx, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); walk 390x844 with the flag on in a preview for the shapes above and attach a screenshot per shape; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
