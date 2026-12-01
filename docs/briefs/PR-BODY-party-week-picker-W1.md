## Summary
The shared after-party 7-day picker component: pick any night from today to today+6, pick a city, join or leave. Flag `VITE_ENABLE_PARTY_WEEK` (plus the party chat flag), default off, NOT mounted (W2 mounts it). The view is always drawn from `get_party_week_v1`, refetched after every join or leave. Head count never shown.

Files: `partyWeekApi.ts`, `PartyWeekPicker.tsx`, `partyWeekPicker.css`, `__tests__/partyWeekPicker.test.tsx`, handover `docs/briefs/HANDOVER-party-week-picker-W1.md`.

Not in this PR: the `featureFlags.ts` `partyWeek` line. It would turn the `dancer-area-isolation` CI job red (not a seam). It needs a separate one-file PR, like #2671.

Preview: none. api.vercel.com is blocked from the worker session; take it from the Vercel bot comment.

## Verified on real data
- Shapes surveyed: prod read-only. Function bodies of get_party_week_v1, register_party_interest_v1 and leave_party_date_v1 (already_in_city_name comes with ok:true; left days have no chat_id; closed days have one). Counts: 1 active city (so the single-city button is the live path), 4 interests, 1 future party date, 1 chat, 0 bans, 42 dancer profiles with no home city, longest active city name 6 chars.
- Checks run: vitest src/modules/dancer-app/screens/nights 6 files / 137 tests green (48 new); tsc --noEmit 0 errors; check:mojibake clean; check-dancer-area-isolation OK; check:integrity ok; eslint on new files 0 problems; /code-review (one round) no findings.
- NOT verified: a real signed-in join/leave on prod (component not mounted, the RPCs write); the Vercel preview; mockup cases H1-H7 / N1-N2 one by one (the mockup artifact was not readable from the worker).

## Phone QA
- Sizes checked: 390x844 (Chromium, throwaway harness page with the poster theme and stubbed RPCs, not committed)
- Walked: mixed week (open + 99+ badge, in dot, left, TIX), none with home city + Other city list + Back, join failure line, single city, in today + Leave, loading ghosts, week fail on nights. No horizontal scroll; day buttons 56px tall; no console errors.
- Not verified: a real phone; inside the real Home/Nights screens (W2); web fonts in the harness (day numbers fell back to serif there).

Coverage: 5/5 RPC day states, 4/4 week replies, 5/5 join errors, 4/4 leave replies, 4/4 start-day cases, 4/4 unread cases.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCMsTEbno6cZgAP2ne
