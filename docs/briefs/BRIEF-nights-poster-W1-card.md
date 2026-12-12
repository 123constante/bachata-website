Branch: claude/nights-poster-card
Size: 5 files, ~380 lines
Brief-version: 2
Model: opus
Lane: normal

# WEBSITE: Nights poster card W1 -- new PartyPosterCard component + joined count in the week type (not mounted, flag off)

Owner "build this" 2026-12-12 (Pro pick). Source of truth: mockup `docs/design/nights-poster/mockup.html.md` (an HTML file; function `ideaB`, CSS block `.b ...`) and the extracted spec `docs/design/nights-poster/n1..n4-*.json` (every element's exact text, box and computed style at 390x844). BUILD FROM THE SPEC FILES, never from a description. Cases: n1 not joined, n2 not joined + Other nights open, n3 joined, n4 joined + Other nights open. Read `docs/design/nights-poster/FEATURE.md` (journeys, grid, silent decisions). Work on a NEW branch from `main`. NEVER run `gh api`. This PR only ADDS a component; nothing mounts it (W2 does).

## What main lacks
- no poster card: grep -r PartyPosterCard src returns nothing
- `PartyDay` has no joined count: grep joined src/modules/dancer-app/screens/nights/partyWeekApi.ts

## Files
0. Write INVENTORY.md first (work notes, not committed): every element of n1..n4 -> where in the code; GAPs. End the PR body with the coverage count.
1. EDIT `src/modules/dancer-app/screens/nights/partyWeekApi.ts`: add `joined: number | null` to `PartyDay`; parse from the RPC day (`d.joined`, accept a number >= 0 else null). Absent = null (the server change ships in a separate admin PR). No other behaviour change. Export a pure helper `joinedLine(inNight: boolean, joined: number | null)` returning `{ sticker: {num: string; label: string}; big: string; count: string | null }`:
   - not in the night: sticker 7 / "to open", big "Plan it together. Opens at 7 dancers", count null.
   - in the night and joined >= 3 (and < 7): sticker (7-joined) / "to go", big "<7-joined> more dancers and it opens", count "<joined> of 7 joined" (mockup n3/n4 show joined = 3).
   - in the night and joined is null or < 3: sticker 7 / "to open", big "You're in. Opens at 7 dancers", count null (never show a small count).
   Unit-test all three.
2. NEW `src/modules/dancer-app/screens/nights/PartyPosterCard.tsx`: presentational component, props: `{day, days, tonight, more, busy, away(joinedNames), onJoin, onLeave, onToggleMore, onPickDay, cityPick?}`. Renders exactly the n1..n4 markup/text from the spec: title "Tonight's group chat" / "<Weekday>'s group chat", sticker, big line ("Plan it together. Opens at 7 dancers" / "4 more dancers and it opens" + stamp "In"), count line, small note ("Only chat members see your name. Mute or report anytime." / "We'll email you when it opens in this app." / "You're in for Sat and Sun. " prefix when joined on another night), buttons "Count me in" / "Join <Weekday> too" / "Other nights" / "Hide nights" / link "Leave <Weekday>". Use HTML entities / ’ for the apostrophe, never the raw character. Open state (chat open) = reuse the existing wording from PartyWeekPicker ("Open the chat" -> same route `/app/party-chat/<chatId>`), Leave hidden when open. Day buttons `disabled` while `busy`. No-home-city case: when `cityPick` is passed render the existing inline city picker UI from PartyWeekPicker (move/reuse its markup, do not invent a new look) in place of the "Count me in" button.
3. NEW `src/modules/dancer-app/screens/nights/partyPosterCard.css`: scoped under `.dancer-app[data-look="poster"]`, tokens --b-bg --b-ink --b-mute --b-red --b-stub --b-tint, fonts Bricolage Grotesque + JetBrains Mono. Explicit px sizes only (html font-size is ~13.5px on phones: rem is wrong). Values copy the spec JSON computed styles and the mockup `.b` CSS. Tap targets >= 44px.
4. NEW `src/modules/dancer-app/screens/nights/__tests__/partyPosterCard.test.tsx`: table test for the 4 spec cases (text content equals the spec's text) + states: busy disables day buttons and join; open state shows Open the chat and no Leave; joined count hidden when joined < 3 or null; away line; cityPick replaces the Join button; no raw U+2019 in the file.
5. (if needed) a tiny `__tests__/partyWeekApi.test.ts` addition for `joined` parsing (absent -> null).

## Do not touch
supabase/**, workflows, scripts/**, .env*, src/lib/featureFlags.ts, PartyWeekPicker.tsx, NightsScreen.tsx, NightsOff.tsx, anything under screens/home.

## Done when
`npx vitest run src/modules/dancer-app/screens/nights` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; `node scripts/check-dancer-area-isolation.mjs`; PR body from template, title `feat(dancer-app): Nights poster card component (not mounted, flag off)`.
