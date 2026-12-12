# Handover: Nights poster card W1 (dt_fb4506e2f6c1)

Branch `claude/nights-poster-card`. Done: all 5 brief files (item 5 folded into partyPosterCard.test.tsx). Left: open the PR (this worker may not use gh api; GraphQL refused) with the title `feat(dancer-app): Nights poster card component (not mounted, flag off)` and the body below; read CI per job; add the Vercel preview URL (api.vercel.com blocked from this sandbox). Next: W2 mounts the card behind the switch.

---

## Summary
W1 of the Nights poster card: adds `PartyPosterCard` (presentational, nothing mounts it; W2 mounts it behind the switch) built from mockup idea B and spec n1..n4, its scoped CSS, and a `joinedLine` helper in `partyWeekApi.ts`. `PartyDay.joined` parsing (absent -> null) was already on main, so this PR only adds the helper and tests for the parse.

- `partyWeekApi.ts`: `joinedLine(inNight, joined)` -> sticker / big line / count. Count shows only when the dancer is in and 3-6 have joined. "1 more dancer" is singular (brief wording plural; grammar fix).
- `PartyPosterCard.tsx`: title, sticker, big line + "In" stamp, count, note (away line), Count me in / Join <Weekday> too / Other nights / Hide nights / Leave <Weekday>, 7-day row when open, chat-open state (Open the chat -> `/app/party-chat/<chatId>`, no Leave), closed state, inline city picker (`cityPick`) reusing PartyWeekPicker's city-list markup and testids.
- `partyPosterCard.css`: all rules under `.dancer-app[data-look="poster"] .ppc`, px only, values from spec JSON computed styles and mockup `.b` CSS.

## Verified on real data
- Shapes surveyed: none via SQL this run (component is not mounted and reads no data; it takes `PartyDay` from the existing parser). Shapes exercised in tests: state none / in / open / closed, joined null / 0 / 2 / 3 / 6 / 7, joined absent / negative / string / fraction from the RPC, away nights, city list loading / error / list.
- Checks run: tsc run on 02797d3: 0 errors in branch files; `npx vitest run src/modules/dancer-app/screens/nights` 8 files / 195 tests passed; `npm run typecheck` 0 errors; `npx tsc --noEmit -p .` 0 errors in branch files; `npm run check:mojibake` clean; `node scripts/check-dancer-area-isolation.mjs` OK; one /code-review round (low) - singular "dancer" and a raw U+2019 fixed.
- NOT verified: production row shapes for `joined` (the server change ships in a separate admin PR, so prod returns no count yet); the full `npm run lint` chain and `npm run pre-ship`; CI job results (not readable from this worker).

## Phone QA
- Sizes checked: 390x844 (Chromium, html font-size 13.5px as on phones), harness page rendering the component in the poster shell look.
- Walked: n1, n2, n3, n4, joined-elsewhere (Join Monday too + away line), chat open, no-home-city picker. Card heights match spec (n1 163 vs 162.9, n3 165 vs 165, n4 231 vs 231); title 221x36, sticker 75x75; every button >= 44px tall; no horizontal scroll; no page errors.
- Not verified: inside the real app (not mounted until W2); real phone; Inter font for the Leave link not loaded in the harness (fallback font).

## Coverage
Spec elements n1..n4 inside the card: 25 of 25 mapped (title, sticker num/label, 7 day buttons + dates, big line + highlight, In stamp, count, note, primary button, ghost/more button, Leave link). Phone frame header/tab bar are outside this component. GAPs: chat-open and closed copy are not in the spec, reused from PartyWeekPicker ("Chat is open!", "This night's chat has closed for you."); joined >= 7 while still state `in` shows the "Opens at 7" line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEZC9YXFvTtKMKCSW6
