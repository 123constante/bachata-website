# New event page: walk differences and the One-date switch

Size: 5 files, 250 lines
Repo 123constante/bachata-website, base main. Flag `organiserMatchCreate` stays off. Design values: `origin/brief/new-night-b:docs/briefs/new-night/sheet-{name,date,words}.json`.

## Files (only these, under src/modules/organiser/p3/new/)
NewNightPage.tsx, sheetsNameDate.tsx, sheetsB.css, newNight.css, one test file in __tests__.

## Fix
1. Phone walk at 390x844 showed: the "&lsaquo; My events" link needs a non-breaking space; row dividers on the page shell are missing; sheet titles are heavier than the spec; sheets sit 8 to 24px higher than the spec boxes; placeholder is paler than spec; the Description sheet header line is missing. Make each equal the spec values.
2. BUG (blocks the flag): after the early server create, switching a weekly or monthly draft to "One event" makes the field sync send `format` one_off. The server refuses with `format_needs_collapse` and every later sync is refused too. The server's way is the command `series.collapse_to_one_off`. Also `format` is in OWNER_CREATE_KEYS but not in OWNER_UPSERT_KEYS (shared/seriesCommands.ts): check what the sync really sends for a one_off to weekly switch. Fix so no sync is ever refused: use an existing command path if the website already has one for collapse; otherwise, once the server row exists and repeats, disable the "One event" chip with a short visible reason. Test: the sent commands for both switch directions. Say in the PR body which you chose and why.
