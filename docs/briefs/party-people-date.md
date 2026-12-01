Branch: claude/party-people-date
Size: 3 files, 50 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: After-party chat -- "N here tonight" becomes date-aware

Since admin#2694 (live 2026-12-01) an after-party chat can open DAYS before the night (7 people join from their tickets). The people strip and sheet in the chat (`src/modules/dancer-app/screens/partychat/PartyChatPeople.tsx` l.25 and the sheet title ~l.55) always say "`{n} here tonight`", which is wrong on Wednesday for a Saturday chat. Work on a NEW branch from `main`. NEVER run `gh api`; read this brief with `git fetch origin brief/claude/party-people-date && git show FETCH_HEAD:docs/briefs/party-people-date.md`.

## What main lacks
- `grep -n "here tonight" src/modules/dancer-app/screens/partychat/PartyChatPeople.tsx` shows 2 fixed strings and no date input.

## Files
- `src/modules/dancer-app/screens/partychat/PartyChatPeople.tsx`
- `src/modules/dancer-app/screens/partychat/PartyChatScreen.tsx` (pass `chat.party_date` down; it already has `ChatInfo.party_date`, l.21/40)
- `src/modules/dancer-app/screens/partychat/__tests__/partyChatPeople.test.tsx`

## Change
1. One pure exported helper in PartyChatPeople.tsx: `peopleLine(n: number, partyDate: string | null, todayKey: string): string`.
   - partyDate null, unreal, or equal to todayKey -> `${n} here tonight` (today's words, unchanged).
   - partyDate after todayKey -> `${n} in for ${formatKeyDayLabel(partyDate)}` (e.g. "9 in for Saturday 6 December"; `formatKeyDayLabel` from `src/lib/londonDate.ts`, full weekday names).
   - partyDate before todayKey (after midnight, chat still open until noon) -> `${n} here tonight` is wrong too: use `${n} in for last night`.
   todayKey = `londonTodayKey()` from `src/lib/londonDate.ts`, read at render.
2. `PartyChatStrip` and `PartyChatPeopleSheet` take a new prop `partyDate: string | null` and use `peopleLine` for the strip count and the sheet title. PartyChatScreen passes `chat?.party_date ?? null` at both call sites (~l.282 and ~l.341).
3. Use HTML entities in JSX text if any punctuation is added; template strings above are plain ASCII.
4. Tests: table for `peopleLine` (today, tomorrow, 3 days ahead, yesterday, null, 'garbage'); render test: strip with a future partyDate shows "in for Saturday ..." and not "tonight". Run the future-date render test on unfixed main first and say in the PR body it failed there.
5. PR body from the template (no TO FILL), title `fix(party-chat): people count says the night's date when the chat opened early`. Handover words in the PR body; add NO file under docs/.

## Do not touch
Nights `PartyChatCard`, DancerBell, chat messages, supabase/**, workflows, scripts/**, .env*.

## Done when
`npx vitest run src/modules/dancer-app/screens/partychat` green (paste counts); `npm run typecheck` clean; `npm run check:mojibake` clean; PR open from claude/party-people-date to main.
