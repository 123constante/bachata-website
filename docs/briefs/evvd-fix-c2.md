# evvd-fix-c2: review fix on PR #3215

Size: 1 file, 3 lines
Design: mockup tiles have the "+" ABOVE the word (the first brief had this backwards). Typing boxes stay at 16px text (owner click 2026-12-14: no iPhone zoom).

Work on the existing branch `claude/evvd-fix-c` (PR #3215). Do not open a new PR.

## Change

`src/modules/organiser/shared/venueAddMatch.css`:

1. Rule `.vam .vam-tile b { order: 2; }`: change to `order: -1;`. Fix the "fix C" comment above it: "+" above the word.
2. Rule `.vam .vam-in`: font size 16px (shorthand `600 16px/21.6px 'Inter Variable', sans-serif`). Leave everything else in the rule.

Change nothing else. If a test asserts the old values, update it.
