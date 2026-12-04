# Brief: festival-feed PR1 (website screens, behind a switch, OFF)

Size: 4 files, 330 lines (cards.tsx, featureFlags.ts, one new test file, one flag-inventory/test update).
Branch: claude/festival-feed-screens. One PR. Max 5 files / 400 lines. Repo: 123constante/bachata-website.
Worker rules: NEVER run `gh api` (permission prompt hangs forever). Push an early checkpoint ([skip preview]) then the final push. Never merge or approve.
Owner decisions are final (plans/FEATURE-festival-feed.md on branch claude/festival-feed-checklist, read with `git fetch origin claude/festival-feed-checklist && git show FETCH_HEAD:plans/FEATURE-festival-feed.md` if present; else this brief is enough).

## Goal
Landing-page festival rows: remote rows show Festival tag + city + range; local card title 2 lines, stamp on the right in ONE line, "Opens 7:00pm" for multi-day. Festival chip unchanged.

## Switch (new, off)
Add `homeFestivalRows` to `src/lib/featureFlags.ts`, env `VITE_ENABLE_HOME_FESTIVAL_ROWS === 'true'` AND `homeFeedLook` style gating NOT required (the flag alone). Default false = output byte-identical to today (all new behaviour behind `flags.homeFestivalRows`). Follow how `homeFeedLook` (line ~239) is declared incl. any flag list/docs/tests that enumerate flags.

## Changes (all in src/modules/home-map/cards/cards.tsx unless noted)
1. TimePills (~line 117): when flag on and the event is format festival (use the existing festival test in mapListDerivations/eventCategory; grep `isOffCityFestival` / `format === 'festival'`), return early BEFORE the split Class/Party branch: dot (6x6, colour #C57B2C) + bold word "Festival" (colour #C57B2C, font-bold) + time text. Time text: if `event.festivalDateRange` is set -> "Opens " + start time formatted like existing formatTimeRange start (e.g. "7:00pm", lower-case am/pm, no end); else the normal from-to range ("7:00pm - 11:00pm"). No time -> just dot + Festival. Never show Class/Party for festivals.
2. LookRow (~380) when flag on: title span becomes up to 2 lines: `text-[15px] font-bold leading-[1.15]`, clamp 2 lines (`display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden`) instead of `truncate`; LiveBadge stays beside it (align items-start). Right stamp: replace the 3-line FreshnessClock stack with ONE line: heat dot 7px (#3fb97f) + text "Updated 4d ago" / "Added 3h ago", `text-[11px] font-bold whitespace-nowrap`, colour #3fb97f, gap 5px, vertically centred, on the right (keep data-feed-right). Reuse relativeShort (do not change it); wording "Updated"/"Added" + " " + relative + " ago". Cancelled pill still replaces the stamp; distance chip rule unchanged (stamp wins when both). Range line (festivalDateRange) stays: 13px, font-semibold 600, amber (existing class).
3. RemoteFestivalRow (~552) when flag on: use the LookRow-like look (card bg, radius 14, p-2, gap-3, 68px thumb via existing hm-look classes IF the section is inside hm-look; else keep rowBase) with: title 15px bold 2-line clamp (struck when cancelled); TimePills line (Festival + Opens time); range line (13px semibold amber) only when `event.festivalDateRange`; bottom line: MapPin icon 11px + city text 13px dim, `truncate`. City text = `event.venue_name` when the row is synthetic (Index.tsx builds venue_name=city) but for real off-city rows venue_name is a hotel: show `${event.area ?? city}`; simplest rule: if event has a city/area field use "City" (+ ", Country" when not UK if country is available on the row); otherwise fall back to venue_name. Document the choice in the PR body. Link target stays `/festival/${event_id}` (left/middle click, copy link unchanged).
4. Calendar tab (CalendarPanel.tsx:195) already renders RemoteFestivalRow: no extra change.
5. Old non-look EventRow branch calls TimePills: item 1 applies there too (flag on). Title/stamp changes are LookRow only.

## Exact CSS from the owner-approved mockup (copy values, do not re-interpret)
row: bg card, radius 14px, padding 8px, gap 12px; thumb 68px radius 10px.
title 15px/700, line-height 1.15, 2-line clamp. times 13px muted. dot 6px. range 13px 600 amber (hsl(41 91% 58%)). sub/city 13px dim (hsl(288 15% 70%)). stamp 11px 700 #3fb97f one line nowrap, right. Cancelled pill (existing) replaces stamp; cancelled row opacity .6, title line-through, thumb grayscale. Use explicit px sizes (html font-size ~13.5px on phones).

## Tests (vitest, table-driven)
Screen x shape: festival row 1-day / multi-day / cancelled / no time / no range / long title / with+without stamp / with distance, remote synthetic + remote real, flag on and off. Flag off asserts today's markup. Keep passing: festivalEveryDay.test.ts, allEventsList.city.test.tsx, feedCardKeepList.test.tsx, lookDistance.test.tsx. Add the new flag to any flag-inventory test.

## Out of scope
No RPC/admin change (PR2), no Index.tsx range (PR3), no change to /festivals hub, search, map card.

## Gate
Run npm run test:unit (touched dirs), lint, tsc, and `npm run pre-ship`. PR body from ~/.claude/docs/pr-body-template.md style: say flag OFF, list "Not verified" honestly (no 390x844 walk by worker; owner's walk is separate).
