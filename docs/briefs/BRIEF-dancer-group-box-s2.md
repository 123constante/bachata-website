# BRIEF: dancer group box with seven blocks (S2 of dancer-rate-and-group)

Brief-version: 2
Size: 5 files, 300 lines
Repo: bachata-website. One PR. Do not merge or approve. Stop after the push and report.

Owner approved the mockup 2026-12-08. Switch: `VITE_ENABLE_DANCER_RATE_AND_GROUP`, default OFF, read at call time
(same shape as `PARTY_WEEK_ENABLED` in `screens/nights/partyWeekApi.ts`). Switch OFF = the box is exactly as today.

## First step: inventory before building
BEFORE changing code, write `docs/design/dancer-group-box/INVENTORY.md`: every field, state, button and message of
the group box today (Website `PartyWeekPicker.tsx` and its callers, the event-page party box, the server reply of
`get_party_week_v1`; the admin app has no screen for it beyond the remove-from-chat tool), each with file:line, and
GAPs listed. End it with a coverage count (items kept / changed / hidden under the switch / gaps). It does not count
toward the 5 code files.

## What main lacks
- extends: the group box on main shows no count of joined dancers and no seven-block progress. -- src/modules/dancer-app/screens/nights/partyWeekApi.ts
- extends: no "Temporary chat closes at 12 noon" tag and no confetti on joining. -- src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
- extends: city names and "Join <city> group" still show when only one city is active. -- src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx

## Files
All under src/.
1. `modules/dancer-app/screens/nights/partyWeekApi.ts`: the switch function; `PartyDay` gains `joined: number | null`
   and `chatExists: boolean`, parsed from `joined` / `chat_exists` (missing or not a whole number >= 0 = null / false).
2. `modules/dancer-app/screens/nights/PartyWeekPicker.tsx`
3. `modules/dancer-app/screens/nights/partyWeekPicker.css`
4. `lib/featureFlags.ts`: register the switch like `partyWeek`.
5. `modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx`

The server already returns both keys (admin migration 20261208173843, live). `closes_at` comes only for open and
closed days.

## Switch ON
Heading stays `Pre-party or after-party?` as the h4, then `Pick a day this week` as a plain line (no separate kicker).
Day buttons stay as live (ticket mark, unread count, joined dot).

Under the days, for states none / in / open, in this order:
1. Tag: `⏳ Temporary chat · closes tomorrow at 12 noon` for today; later days `closes <Weekday> at 12 noon`
   (the day AFTER the picked date). If `closesAt` is present, take the weekday from it in Europe/London.
2. State `in` only: the live stamp style (`.in2`), text `You’re in`.
3. Big line: `Only N more and it opens` (N = 7 - joined; "N more" red); joined 0: `Be the first in` ("first" red);
   joined >= 7, state open, or chatExists: `Chat is open!` (red).
4. Seven blocks. First min(joined,7) filled red. When I am in (state in or open) the LAST filled block is amber
   (mine). The next empty block is dashed and pulses.
5. Line: `N of 7 joined`; above 7: `N joined`.
6. `Plan your pre-party or after-party for tonight.` or `... for <Weekday>.`; state in adds
   ` We’ll email you when the chat opens.`
7. Button: none = `Join the group` (live busy text `Joining…`); in = ghost `Leave the group` (hidden once
   chatExists; live busy text); open = `Open the chat`.

`joined` null: no big line, no blocks, no count line; show the sentence `The chat opens when 7 dancers join.`
States left / closed: keep today's line `This night’s chat has closed for you.`, no tag, no blocks.
Loading, load error, banned/hidden, and the error words (`Could not join. Try again.`, `Could not leave. Try again.`,
`That night has passed. Pick another.`) stay as live.

City words: while exactly one active city, no city name anywhere in the box (buttons, text, day labels,
"You're in", "group is open") and no `Other city`. The join still sends that city id. The active city list must be
loaded for every state (today it loads only for state none). With 2+ active cities keep today's city buttons and
names (the new tag, blocks and lines still show when `joined` is not null).

Confetti: on my successful join, and the first time this mount shows a day in state open. 36 pieces, colours
#e23b26 #f0a51e #1f7a4d #151311, removed after 1.4s. None when `prefers-reduced-motion: reduce` (also guard
`matchMedia` being absent in tests). On my join the new amber block pops.

## Exact CSS (from the approved mockup; scope every rule under `.dancer-app[data-look="poster"] .pwk`)
```
.tag{display:inline-block;margin-top:12px;background:var(--b-ink);color:var(--b-bg);border-radius:5px;padding:6px 9px;font:800 11px "JetBrains Mono",monospace;letter-spacing:.04em;text-transform:uppercase}
.big{margin-top:12px;font-size:28px;font-weight:800;letter-spacing:-.04em;line-height:1.05}
.big em{font-style:normal;color:var(--b-red)}
.seg{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:10px}
.seg i{height:34px;border:2px solid var(--b-ink);border-radius:5px;background:var(--b-bg)}
.seg i.f{background:var(--b-red)}
.seg i.me{background:#f0a51e}
.seg i.next{border-style:dashed;animation:pulse 1.2s infinite}
.seg i.pop,.in2.pop{animation:pop .5s cubic-bezier(.3,1.8,.5,1)}
.sub{font:800 12px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--b-mute);margin-top:6px}
.c{position:fixed;width:8px;height:13px;top:45%;left:50%;pointer-events:none;z-index:9;animation:fly 1.3s ease-out forwards}
@keyframes pop{0%{transform:scale(.3)}100%{transform:scale(1)}}
@keyframes pulse{50%{transform:scale(1.1)}}
@keyframes fly{to{transform:translate(var(--x),var(--y)) rotate(540deg);opacity:0}}
@media (prefers-reduced-motion:reduce){.seg i,.in2{animation:none!important}.c{display:none}}
```
Prefix the keyframe names (`pwk-pop` etc.) so they cannot clash. `.pick` already has its own `.d` date line: keep it.
Blocks are decoration (`aria-hidden`); the count line carries the number.

## Tests
Switch off renders as today; 0 / 4 / 7 / 9 joined; null count; none + chatExists; amber block only when in;
one city shows no city name; two cities keep city buttons.

## Checks
Typecheck and the touched tests green. No new dependency. PR body needs the Verified / Not verified block.
