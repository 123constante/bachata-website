---
paths:
  - "src/modules/organiser/**"
  - "src/modules/organiser-self-serve/**"
  - "src/modules/areas/**"
  - "src/components/profile/TeacherDashboard.tsx"
  - "src/components/profile/DJDashboard.tsx"
  - "src/components/profile/OrganiserDashboard.tsx"
---

# Dashboard look (organiser, teacher, DJ)

*Scoped rule. Owner decision 2026-12-01 (click questions), after approving the
organiser Home v2 mockup: https://claude.ai/artifact/HiMLDAe9q85p9hzCQm3iAo
(Version 2, "v2 Opus simpler white"). On these dashboards this rule WINS over
`design-density.md`; public dancer-facing pages stay compact.*

Every dashboard screen (organiser, teacher, DJ) follows these four rules:

1. **One job per screen.** Each screen does one thing. Anything else moves to
   another tab or screen. If a screen needs two jobs, split it.
2. **One big button.** One orange main button (#f0703a, dark text,
   52px tall, full width). Every other action is a quiet text link.
3. **Plain white, few lines.** White background and cards, LIGHT ONLY (no
   dark-mode variant). Thin 1px light-grey borders, no shadows. A heading, at most
   one short supporting line, then the button. Room to breathe: about 28px
   between blocks, 20px card padding.
4. **Big number.** When a screen is about a count (tickets sold, came in,
   views), show that one number huge (about 72px), with a short label beside it.

Lists under the main card stay short (about 3 rows, a "See all" link for
more). Font Outfit; 44px minimum tap targets; px sizes, not rem (phones set
html to about 13.5px).

Colours above are TARGET values, written as hex on purpose: today
`src/modules/organiser/theme.css` (`.org-theme`, "Dark only") sets `--btn` to
cream and `--line` to dark, so `var(--btn)` there is NOT orange. During the
rollout a screen is either fully rebuilt (light, this rule) or left as it is
(old dark theme); never mix the two themes on one screen. The dark theme is
retired screen by screen as each group is rebuilt.

Shared parts used outside dashboards (`src/modules/organiser/ui`,
`src/modules/areas/shared`, `areas/home/AccountAreasRow`, `organiser/edit-in-place`)
also appear on dancer or public screens: change them only through a
dashboard-scoped variant, never by restyling the shared part.

Reference build: the v2 mockup above. Rollout plan: rulebook and shared parts
first, then screens group by group (Home, Events, New event, Night tools,
Tickets and payouts, You), each through the normal METHOD steps. Teacher and
DJ dashboards follow after organiser Home ships (owner click 2026-12-01): big
number = classes or gigs coming up, next 3 listed, one button "Share my page".
