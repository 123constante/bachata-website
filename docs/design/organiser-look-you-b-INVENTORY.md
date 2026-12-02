# You hub new look: inventory (group 6 part B)

Flag `organiserLookYou`. All new styling lives in `src/modules/organiser/p3/you/look.css`, scoped under `.you-look`.

| Where | What it touches | New look sets |
|---|---|---|
| `YouScreen.tsx` root `.p3-stack` | frame | adds `you-look` (white, light only) |
| `YouScreen.tsx` NEW `YouLookHead` | headline, sub, big button | h2 28/700 #1d0a03; sub 16 #5f5248; button 52px, 15px radius, #f0703a |
| `YouScreen.tsx` `PageCard` (`.p3-card`, `.p3-tag-*`) | card border, radius, tag colours | 1px #e4dbd2, 20px; ok #e2f4ea/#17663f, warn #fde8dc/#8a3510 |
| `YouScreen.tsx` `NavRow` (`.p3-navrow`, `.p3-chev`, `.p3-count-warn`) | row height, dividers, chevron, badge | min 56px, 1px #e4dbd2, #5f5248, warn tag |
| `YouScreen.tsx` `LegacyAreaLink` (`.p3-link`) | link colour | #a8461a, 44px |
| `YouScreen.tsx` `StateCard` / `RetryButton` (loading, error, no page) | card, button | card and button rules above |
| `youRows.ts` | no styling (data only) | none |
| `surface.tsx` `P3PushedShell` header and main | frame for Switch, Add page, Account | adds `you-look` behind the flag, no markup moves |
| `AddPageScreen.tsx` | no own styling; uses the shell and `StateCard` | none (covered by the shell) |
| Add page body (`OnboardingView look="p3"`), Account, Switch bodies | shared `.p3-*` classes | covered by the same scoped rules |

GAPs: Switch, Account and Add page bodies are styled only through shared `.p3-*` classes (no per-element audit of their inline styles). The shell skin also applies to other screens inside `P3PushedShell` (Team, page editor) while the flag is on.
Coverage: 1 / 1 files with own styling skinned; 2 files data-only or pass-through.
