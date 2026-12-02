# Switch pill areas B1 -- inventory

Callers of `SwitchSheetV2`, `SwitchPill`, `ProfileSwitcher`, and every `where.area` check inside them.

| # | file:line | what | verdict |
|---|---|---|---|
| 1 | SwitchSheetV2.tsx `SwitchSheetV2` pill gate | `pillProp && switchPillV2 && area organiser` | changes: adds teacher/dj behind switchPillAreas |
| 2 | SwitchSheetV2.tsx closed-button `current` lookup | `sheetCards(sides, undefined, where)` | keeps (organiser); teacher/dj use dancer side for the pill |
| 3 | SwitchSheetV2.tsx `const dancer = where.area === 'dancer'` | dancer-only label style | keeps |
| 4 | SwitchSheetV2.tsx `Sheet` | no `where.area` check; Teacher/DJ `current` comes from `sheetCards` (slice A) | keeps |
| 5 | SwitchPill.tsx | no `where.area`; new `role` prop | changes |
| 6 | ProfileSwitcher.tsx:57 | routes to SwitchSheetV2 when `switchSheetV2` | keeps |
| 7 | ProfileSwitcher.tsx:68 `dancer` | classic sheet styling | keeps |
| 8 | ProfileSwitcher.tsx:217 | classic sheet settings link: `area === 'dancer' ? APP : ACCOUNT` | GAP: teacher/dj would get the organiser link; file not in B1 list; classic sheet only, V2 sheet has no settings link |
| 9 | R4Shell.tsx:79 / :100 | organiser callers (pill / no pill) | keeps |
| 10 | OrganiserShell.tsx:52 | organiser caller | keeps |
| 11 | SwitcherGate.tsx:14 | dancer caller | keeps |

No Teacher/DJ caller exists yet (B2). Admin app: none. Public page: none.

GAPs: #8.

Coverage: 11/11 classified (10 keep or change, 1 GAP).
