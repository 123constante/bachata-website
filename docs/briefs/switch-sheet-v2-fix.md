# Brief: Switch sheet v2 fix (match the approved mockup: title, role-colour avatars, names)
Brief-version: 1
Branch: claude/switch-sheet-v2-fix
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, ~150 lines max

## Goal
PR #2747 (merged, flag `switchSheetV2` / VITE_ENABLE_SWITCH_SHEET_V2, still OFF in prod) works, but the owner's Dell walk at 390x844 found three places where it does not match the approved mockup v4 (https://claude.ai/artifact/JQ9Lt8fUpjwe49V2X4muoL; its source CSS: .pc, .av, .nm, .sub, .st). Fix only these. Flag off must stay byte-identical (do not touch ProfileSwitcherR4, SwitcherSoonR4, Classic, ProfileSwitcher.tsx).

## What the walk saw (real screenshot, test account that holds Dancer + 2 organisers + Teacher + DJ)
1. No visible "Switch profile" heading. The h2 exists in `SwitchSheetV2.tsx` but does not show (only the X button is visible in the header row). Find why (site CSS on h2, colour, or the sr-only pattern) and make it visible. Mockup: 20px, bold (700), colour #17161a, left aligned, same row as the close X. Set colour and weight with explicit inline style so no global h2 rule can hide it.
2. Avatars: mockup = round 48px avatar, the profile photo if there is one, else the first letter of the name in WHITE on a circle filled with the ROLE colour (Dancer #2f6bdc, Teacher #7a45c8, DJ #cf3b78, Organiser #e2792a). Today non-current cards show a grey letter circle (and Teacher/DJ a grey T / D). Use a photo when the side has one (reuse what SideAvatar already reads; do not add queries), else the role-colour initial circle. Keep size 44 or 48px.
3. Names: Teacher and DJ cards read "Teacher / Teacher" and "DJ / DJ". Mockup: first line is the person's NAME (the Dancer profile name, e.g. "Walker"), second line "Teacher" or "DJ" in the role colour (bold role word, per mockup `.sub b{color:var(--c)}`). If no dancer name is loaded fall back to the role word (never blank). Also colour the role word in the status line of EVERY card in its role colour (bold), keep the rest of the status line grey.

## Files
- src/components/account/profiles/SwitchSheetV2.tsx
- src/components/account/profiles/switchR4Model.ts (only if the Teacher/DJ display name must be computed here; keep it pure)
- src/components/account/profiles/__tests__/switchSheetV2.test.tsx

## How
0. INVENTORY: this is a small fix to a screen already inventoried in docs/design/switch-sheet-v2-INVENTORY.md. Add a short "Fix round" section to that doc (does not count toward the file limit) listing the three items, each marked changes, and ending with coverage count 3/3.
1. Tests first, see red: (a) heading text "Switch profile" is in the DOM and its inline style is not display none / not sr-only / has fontWeight 700; (b) a non-current dancer card without photo renders an initial circle whose background is #2f6bdc; organiser #e2792a; teacher #7a45c8; dj #cf3b78; (c) held Teacher card first line = dancer name, second line contains "Teacher"; with no dancer name first line = "Teacher"; (d) all earlier cases in the file still pass.
2. Run `npx vitest run src/components/account/profiles`, `npm run typecheck`, `npm run check:mojibake`. Use HTML entities for punctuation in JSX.

Must hold: no new queries or writes; flag off identical; leave-guard untouched; light-only white sheet; tap targets stay >= 44px.

## Do NOT touch
Everything not listed under Files, especially ProfileSwitcherR4.tsx, SwitcherSoonR4.tsx, ProfileSwitcher.tsx, AreaFrame.tsx, AccountShell.tsx, organiser/switch/index.tsx, calendar files, ui/dialog.tsx, supabase/**, scripts/**, workflows.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; last commit subject ends with the [worker-done ...] marker.
