# evfest-top: festival event page gets the new top (ev-festival)

Size: 5 files, 250 lines
Design: owner click 2026-12-14 "New top, keep the rest". Frozen picture = night-timeline mockup, case "fest" (markup below). Do not redesign anything.

Repo: 123constante/bachata-website. New branch `claude/evfest-top` off main. Never run `gh api`; read this brief with `git fetch origin brief/evfest-top && git show FETCH_HEAD:docs/briefs/evfest-top.md`.

## Inventory first
Before building, write `INVENTORY.md` in the PR description: every field, state and option of the current festival event page on the Website (`R4Night.tsx`, `R4NightV2.tsx`), the admin app and the public page, with file:line, GAPs listed. End with a coverage count (kept / moved to top / removed by this brief). Nothing outside "REMOVE" below may disappear.

## When it applies
`flags.organiserMatchEventPage && ws.series.format === 'festival'`, inside the existing `organiserLookNight` branch (`src/modules/organiser/p3/r4/R4Night.tsx` and `R4NightV2.tsx`). Every other case renders exactly as today (test this).

## New top (reuse `p3/v2/EventShell.tsx` classes and `eventShell.css`; export `pillOf`, `ShareBox` rather than copy)
1. Top row: `‹ My events` (to `P3_PATHS.events`) and status pill (`pillOf`). Bottom tab bar hidden, as `.evs-page` already does.
2. Centred title `Festival` (23px/700) with the event name under it (12px, #6b5f57).
3. Day squares, one per festival day, flex row gap 8px, horizontal scroll if they do not fit: button, three across 358px (about 104px wide, 120px tall), 2px solid #e8e2dc, radius 16px, padding 10px 0, 15px/600 #6b5f57: weekday `Fri`, day number 34px/900 #1d0a03, month `Feb`, and `First day` / `Last day` in 12px on the first and last (none on a one-day festival).
4. Under them: "Festival sessions are set with the Bachata Calendar team. Ask us to change the programme." (13px, #6b5f57).
5. Three equal pill buttons (min-height 40px, 1px #e8e2dc, radius 99px, 13px/600): `Tickets` (existing tickets route, only when ticketing), `Description` (`P3_PATHS.eventDetails`), `Headliners` (`${P3_PATHS.event(id)}/headliners`, only when `headliners`). These are links to the existing screens.
6. Tapping a day opens a `V2Sheet` titled "Festival days": bold range (`Friday 5 to Sunday 7 February`; one day: `Friday 5 February`), "Festival days are set by the Bachata Calendar team. Ask them to move a day.", button "Ask the team" linking to `dancerMessageUsUrl("Hi! Please help with the days of my festival: <name>")` (same helper as `p3/v2/OrgSheet.tsx`), new tab.
7. Fixed footer like `EventShell`: `See it as dancers see it` + `Share the festival` (opens ShareBox), disabled with the reason line when there is no public page, same rules as EventShell. No `occurrenceId` in the links.

## Keep below the top (the rest of today's page)
The white card only when it has something to show (tickets sold, checked in, money, errors, pill-independent notes, or tonight's `Open door scanner`), WITHOUT the name, date heading, when/repeat lines and `Share this night` button. Then going, refunds, guest list, raffle, and the rows: Guest list, Edit this night, All dates, More settings, Cancel this night. REMOVE for festivals only: the `← Events` link, rows Tickets, Headliners, Description and pictures, Share this night (now at the top or footer).

## Days
Each festival is ONE date row (all 11 live ones). First day = that row's `occurrence_date`. Last day = the London calendar date of the occurrence END; if the end hour is before 12:00 it counts as the previous day (an end of 02:00 Monday means last day Sunday); never earlier than the first day. The workspace read does not return the end: use the existing public event read that returns `occurrence_ends_at` (see `src/integrations/supabase/eventRpcs.ts` and `modules/event-page/useEventPageQuery.ts`; do NOT add or change any database function). While loading, or when there is no public page (draft/ended), or on error: show the single first-day square with no First/Last label; nothing else is blocked. Put the date arithmetic in a small pure function with tests (end 02:00 next day, end 23:00 same day, end 16:00, no end, month boundary).

## Real shapes (prod, counts only)
11 live, 1 draft, 2 ended, 2 archived festivals; each has exactly 1 date row; live ones span 2 to 6 days; end hours 01:00 to 23:00; many are already past.

## Rules
No flag turned on. No DB change. No new dependency. `&rsquo;`/`&lsaquo;` entities in JSX. Tap targets in px. Never merge or approve, never `--no-verify`. Run targeted tests and eslint on changed files, push once with `[worker-done <ticket>]` on the final commit subject, open a PR with the repo template ("Verified on real data" + "Not verified"), stop and report.
