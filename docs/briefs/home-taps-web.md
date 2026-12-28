# Brief: Home tap counter: send counts from the home page
Brief-version: 2
Branch: claude/home-taps-web
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 6 files, 260 lines
Design: none (nothing visible changes; counting only)

## Goal
Count how often each control on the public home page is used, by calling the
database function `record_home_tap_v1(p_kind text, p_user_agent text)`, which is
already live on prod. Nothing a visitor can see changes. No switch.

Never run `gh api` in this repo (it stalls on a permission prompt). Read this
brief with `git fetch origin brief/home-taps-web && git show FETCH_HEAD:docs/briefs/home-taps-web.md`.

## What main lacks
- No helper sends a home tap kind to the database once per page load -- grep: recordHomeTap
- Home controls carry no tap kind marker for one shared listener -- grep: data-home-tap

## Files
- src/lib/homeTaps.ts (new)
- src/lib/__tests__/homeTaps.test.ts (new)
- src/modules/home-map/HomeMapShell.tsx
- src/modules/home-map/HomeMapCard.tsx
- src/modules/home-map/cards/AllEventsList.tsx
- src/modules/home-map/EventMap.tsx

## What to build
1. `src/lib/homeTaps.ts`: `export type HomeTapKind` = exactly these 11 strings:
   `open, map_touch, map_card, near_me, word_all, word_date, date_picked, menu_parties, menu_classes, word_festivals, event_row`.
   `export function recordHomeTap(kind: HomeTapKind): void`. Rules:
   - each kind is sent at most ONCE per page load (module-level Set; export a
     test-only reset);
   - same gate as `src/lib/listImpressions.ts`: skip when `navigator.webdriver`,
     and when `flags.enableEventTracking` is off; no new flag;
   - client from `getSupabase()` (never a static supabase import: vendor-supabase
     must stay out of the first-load graph, puller ratchet);
   - call `supabase.rpc('record_home_tap_v1', { p_kind, p_user_agent: navigator.userAgent })`;
     if the generated types lack the function, cast the call narrowly in this one
     file, do not regenerate `types.ts`;
   - fire and forget: every error is swallowed, nothing is awaited by a caller,
     a tap is never delayed or blocked.
2. `HomeMapShell.tsx`: on mount call `recordHomeTap('open')`. Add ONE delegated
   `click` listener on the shell root: `closest('[data-home-tap]')`, and if the
   value is a known kind, `recordHomeTap(value)`. Remove it on unmount. Unknown
   values are ignored.
3. Add `data-home-tap="<kind>"` to the controls that exist TODAY, attribute only,
   no class, style, text or structure change:
   - `near_me`: the Near me control;
   - `map_card`: the map card that opens the big map (`HomeMapCard.tsx`);
   - `event_row`: each event row or card link in `cards/AllEventsList.tsx`;
   - `map_touch`: first pointer or touch on the small map (`EventMap.tsx`); if the
     map swallows clicks, call `recordHomeTap('map_touch')` from its existing
     first-interaction handler instead.
   The other kinds (word_all, word_date, date_picked, menu_parties, menu_classes,
   word_festivals) get their markers in the next job; keep them in the type.
4. Tests (vitest): each kind sent once per load even when tapped 3 times; a
   second kind still sends; webdriver and tracking-off send nothing; an rpc
   rejection is swallowed; the delegated listener ignores an unknown value and a
   click outside any marker. Typecheck the new test file.
5. Prove nothing visible moved: screenshot of the home page at 390x844 before
   and after is identical; say so in the PR body.

## Do NOT touch
workflows (.github/**), .env*, any file not listed under Files. No CSS. No
change to `src/integrations/supabase/types.ts`. Calendar files in the project
CLAUDE.md density exclusion list.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: counts are sent for signed-out visitors (the function is granted to anon); tested with a mocked client.
- No signal: the call fails quietly; the tap still does what it did before; tested with a rejected rpc.
- Reload or Back: a reload is a new page load, so each kind may be sent once more; Back from an event to a still-mounted home sends nothing new.
- Second save: a second tap of the same kind in one page load sends nothing (tested).
- Account type: the website sends for every account; the database drops admin visits and bots.
- Off or not loaded: with event tracking off nothing is sent (tested); if the function is missing the error is swallowed.

## Done when
One push; PR body lists the checks run and what was NOT verified; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
