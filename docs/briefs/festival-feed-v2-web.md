# Brief: festival feed PR3, website reads get_public_festivals_list_v2 (range on remote festival rows)

Repo: 123constante/bachata-website. Branch claude/festival-feed-v2-web. One PR, max 5 source files + tests. NEVER run `gh api` (permission prompt hangs); read files with git.

Size: 5 files, 250 lines
Design: no new screen. Display already built in PR1 (#2841); owner-approved mockup https://claude.ai/artifact/BeBj9YbYUJXbb6LNuuCsAX (design = festival row with date range, already shipped behind flag homeFestivalRows). This PR only feeds the range data.

## Context
Admin#2854 is merged and applied to prod: `public.get_public_festivals_list_v2()` = v1 columns + `end_date date` (last programme day; NULL when one day or no programme days). Same grants (anon ok). PR1 (#2841) already shipped flag `homeFestivalRows` (src/lib/featureFlags.ts:247, OFF) and `festivalDateRange` display in src/modules/home-map/cards/cards.tsx.

## Do
1. `src/lib/festivalsList.ts`: call `get_public_festivals_list_v2` first; if that rpc returns an error whose code is PGRST202 or 42883 (function missing) or message mentions "Could not find the function", fall back to `get_public_festivals_list_v1` once. Any other error: throw as today. Add `end_date: string | null` to `FestivalsListRow` and `end_date?: string | null` to `FestivalListItem` (map `end_date: row.end_date ?? null`). Keep `FESTIVALS_LIST_QUERY_KEY` UNCHANGED. Other readers (FestivalHub, /festivals SSR loader, home rail, search) ignore the new field: do not touch them.
2. `src/integrations/supabase/types.ts` (~line 16063, next to `get_public_festivals_list_v1`): add `get_public_festivals_list_v2` with the same shape plus `end_date: string | null`. File is huge: use `scripts/safe-edit.py` (see CLAUDE.md file-write safety). `scripts/rpc-typing-allowlist.json` (~line 32): add `"get_public_festivals_list_v2": 1`, keep v1 (fallback still calls it).
3. `src/pages/Index.tsx` (~line 116, synthetic remote row): when flag `homeFestivalRows` is ON and `f.end_date` is set and `> f.date`, add `festivalDateRange: festivalRangeLabel([f.date, f.end_date])` (import from `@/modules/home-map/mapListDerivations`; it returns the en-dash label e.g. "11–14 February"). Flag OFF: row object identical to today (no new key). `collapseFestivals` keeps a preset range when its own computed one is null (mapListDerivations.ts:566-568): do not edit it.
4. Tests (vitest): festivalsList: v2 used and `end_date` mapped; v2 missing (PGRST202) falls back to v1 with `end_date` null; other error throws. Index remote mapping (or the smallest extractable helper): flag on + multi-day gives range; one-day/null end gives none; flag off gives none. Table-driven; run new tests against unfixed code first.
5. Use HTML entities / `–` escapes, no raw Unicode punctuation in source.

## Real shapes (prod 2026-12-04, 11 festivals, all multi-day)
ABCD 2027-02-11 to 2027-02-14 ("11–14 February"); Budapest 2027-02-26 to 02-28; Sueno Winter Weekender 2026-11-28 to 11-29. Cross-month check: use a fixture like 2027-03-29 to 2027-04-01 ("29 March – 1 April").

## Done when
Flag off: remote rows byte-identical to today. Flag on: remote row carries the range. `npm run test:unit` on the touched tests green, `npm run lint` chain green, PR body has the "Verified on real data" block (Not verified: flag-on phone walk at 390x844 is owed by the lead). Do not turn any flag on. Do not commit under plans/.
