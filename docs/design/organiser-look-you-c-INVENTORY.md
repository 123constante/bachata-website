# Organiser look, You group, part C (Team): inventory

Flag `organiserLookYou` (VITE_ENABLE_ORGANISER_LOOK_YOU), OFF. Skin = `.team-look` in `src/modules/organiser/p3/r4/team-look.css`. Live screens: route `team` -> `R4Team` (flag `organiserTeamR2` OFF) or `R4TeamR2` (ON); `team/add` and `team/:userId` -> `TeamFlow` picks AddSomeone/Person or the R2 pair.

| Where (file:line, today) | Thing | New look sets |
|---|---|---|
| R4Team.tsx root `r4-stack` | page | white, `.team-look`, 28px gap, light only |
| R4Team.tsx `Group` h2 `r4-label r4-h2` | role headings | 20px/700 #1d0a03, no caps |
| R4Team.tsx `Group` rows `r4-row` | people (name, chevron, "you" end) | 56px rows, 1px #e4dbd2 dividers, card radius 20px |
| R4Team.tsx `WaitingSection` | "Waiting to join (n)" own h2, `r4-pill-grey` "Waiting" | warn tag #fde8dc / #8a3510 |
| R4Team.tsx `InvitedSection` | invited rows, role pill | same tags |
| R4Team.tsx add button `r4-btn r4-btn-42 r4-btn-link` | the one orange button | #f0703a, 17px/600, min 52px, radius 15px, text #1d0a03 |
| R4Team.tsx sheet (search `r4-in`, chips `r4-chip`, Add `r4-btn`, link `r4-linkbtn`) | Add a teammate sheet | 52px input radius 15px, 44px chips, accent text #a8461a |
| R4Team.tsx error card / retry `r4-btn-quiet` | failed load | quiet white, 1px border |
| R4Team.tsx door invite row `r4-row` | Door invite link | 56px row |
| R4TeamR2.tsx h1 `r4-label r4-h2` | "Team" | 28px/700 |
| R4TeamR2.tsx rows (inline `padding`, `opacity`, avatar 32px, Switch `r4-pill-live/grey`) | people, two switches | inline styles untouched (layout); pills become ok/warn tags |
| R4TeamR2.tsx remove/cancel sheet `r4-btn`, `r4-btn-quiet` | confirm | orange / quiet |
| R4TeamR2.tsx Recent changes, undo `r4-linkbtn` | undo | accent #a8461a, 44px |
| team/AddSomeone*.tsx, Person*.tsx root `flex flex-col gap-3 p-3` | utility classes using `var(--fg/--mut/--card/--card2/--danger)` | root gets `.team-look`; vars re-pointed, controls get border and radius 15px |
| team/p3TeamBits.tsx:6,16,18 | page-name caption, requests-error retry (inline 44px) | via re-pointed vars only |

Added (flag on only): `TeamLookCount` (`data-testid="team-look-count"`), 72px bold number plus "people on your team" (1 -> "person"), in R4Team and R4TeamR2.

GAPs: Shell chrome (title bar, back link) of Add/Person is outside `.team-look` and keeps the old theme; Door-invite screen is group 4, untouched; the mockup's "no right value" in rows is not applied (the "you" tag, role words and switches are controls/information and stay); R2 role is a right value, kept. Person screen's Tailwind controls are skinned by attribute selector (class names unchanged).

Coverage: 16 listed items skinned, 2 gaps by design, 0 controls dropped.
