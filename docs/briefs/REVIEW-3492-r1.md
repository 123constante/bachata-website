# Independent quick review r1: Website PR #3492 at head 64e626f6a (fetch for the full sha)
Repo 123constante/bachata-website. Read-only. Branch claude/going-faces-a-calendar. Look-only removal: the calendar (/parties, /classes) no longer shows any going number or reads get_nights_going_v1.
Size: 9 files, 280 lines
Design: none (removal only)
Head: git fetch origin claude/going-faces-a-calendar; sha must start with 64e626f6a.
Check (prove with a command): (1) grep src for CalendarGoingFeed, goingCount, get_nights_going in calendar code: no live reader left on the calendar; event page and dancer-app going code untouched; GOING_CHECKIN_ENABLED unchanged. (2) EventCalendar.tsx and CalendarListView.tsx still compile and render: run the calendar tests plus npx vitest run src/components/calendar src/modules/going. (3) No dangling import, no unused export (knip is already green). (4) The deleted goingCountSwitch test is replaced by calendarNoGoing.test.tsx that really fails if a going chip returns (mutate one line to prove). (5) Allowlist JSON still valid.
Output: review doc docs/review/3492-r1.md on your own claude/review-* branch with first line "# Review PR #3492 r1, head <full 40-hex sha>" and heading lines `## Verdict: PASS` (or PASS WITH NITS or BLOCK) and `## Hard-tier: PASS|FAIL`. Never merge or approve; no code changes.
