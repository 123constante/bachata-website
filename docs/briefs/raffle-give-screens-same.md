# Gift screens: ship the drawn screen file, do not rewrite it

Brief-version: 2

## What main lacks
- The gift screens sit in open PR 3918 on feat/raffle-give-friend (head 033d832c, two review rounds passed). The app file there rewrites the approved drawing's file, so the merge gate refuses it. -- grep: CantComeWithFriend

## Files
- src/modules/raffle-win/screens/GiveScreens.tsx
- src/modules/raffle-win/screens/ (new wrapper file beside it, for states and data)
- src/modules/raffle-win/give/
- src/pages/RaffleGift.tsx
- src/pages/RaffleWin.tsx
- src/modules/dancer-app/screens/home/RaffleCantCome.tsx
- src/modules/dancer-app/screens/home/homeRaffleWin.tsx
- prototype/raffle-friend/ (only the drawing's imports, if needed to build it)

Size: 8 files, 400 lines
Branch: feat/raffle-give-friend (existing branch, existing PR 3918). No new PR.

## The rule the gate applies
It compares src/modules/raffle-win/screens/GiveScreens.tsx with prototype/raffle-friend/screens/GiveScreens.tsx, line by line, trimmed. It ignores imports, comments, lines under 12 characters and closing tags. Order does not matter.
- At most 3 drawn lines may be changed or gone (the drawing has 90).
- At most 15 new lines may be added.
- The screen file may not import supabase or react-query.
Today: 60 drawn lines changed or gone.

## Fix
- Start from the drawn file, unchanged, at the app path.
- Do not edit the drawing to make it match the app. The drawing under prototype/ keeps its lines.
- Put extra states, data, handlers and variants in other files: a wrapper or a second component file. Those files render the drawn components and pass them what they need.
- Where the drawn component cannot take real data without changing a line, use the 3 changed and 15 added lines for props.
- Keep the behaviour of head 033d832c exactly: every state, message, link, token and tap. Keep the tests; change a test only for a moved import.
- Do not put the same drawn markup into a second file to get round the count.
- If it cannot be done inside the limits: stop, push nothing that changes behaviour, and report which drawn lines block it and why.

## Check before the last push
Count it with a small script of your own (not committed) using the rule above, and put the two numbers in the PR body. Run the tests, typecheck, lint and build.

## Six situations
- Signed out: same as head 033d832c (the friend's page works signed out).
- No signal: same messages as now; a typed phone number is not lost.
- Reload or Back: unchanged.
- Second save: a second tap sends nothing twice, as now.
- Account type: unchanged.
- Off or not loaded: loading and dead-link states unchanged.

## Rules
Follow CLAUDE.md. Do not touch supabase/**, workflows or scripts/**. Do not merge or approve.
