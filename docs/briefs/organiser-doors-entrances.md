# Brief: front door for organisers, entrances (every way in opens the one door)
Brief-version: 2
Branch: claude/organiser-doors-entrances
Lane: careful, Opus. Repo 123constante/bachata-website. New branch from main, one new PR.
Size: 14 files, 500 lines
Design: https://claude.ai/artifact/CSwX1zt1D7oHvgsgvAqmVy (owner said "Build this" 2026-12-22; FROZEN). The entrance pages themselves are not redrawn: change targets and the words named here, nothing else in their look.

Read first:

    git fetch origin main brief/organiser-doors-entrances
    git show origin/brief/organiser-doors-entrances:docs/briefs/organiser-doors-entrances.md

## Inventory first
Before editing, grep main for every link or redirect that takes a person to organiser set-up: `/start-organiser`, `/account/new`, `/account/p3/start`, `getListedTarget`, `WHATSAPP_GET_LISTED_URL`, `newOrganiserLanding`, `organiserEntryPath`, the organiser tile in the dancer app onboarding. Put the table (entrance, today's target, target with the switch on, test) in the handover. Line numbers and facts on this page are leads: check each by grep.

## Goal
Done sentence 1: every organiser entrance opens the one door (`/add-events`); none opens `/start-organiser` or WhatsApp first. Done sentence 4: a new organiser is never asked for dancer details before their page shows.

## What main lacks
- extends: the door address exists, but no button or link points at it. -- src/lib/getListedTarget.ts
- extends: a person with no organiser page is still sent to the old Welcome screen. -- src/lib/auth-otp-routing.ts

## Switch
All of it is behind the existing `organiserDoor` flag (off in production). Switch off: every target, label and redirect is exactly as on main. Prove that with tests.

## What to build. Commit and push after each part.
### Part 1: public buttons (switch on)
1. Footer "Get listed" (WhatsApp) becomes "Add your events" to `/add-events`. -- src/lib/contactLinks.tsx
2. /organisers: the three buttons (desktop "List your night", desktop "Join as an organiser", phone "Join") open `/add-events` and say "Add your events". Keep one shared helper for the target. -- src/pages/Organisers.tsx
3. /for-organisers: the main button becomes "Add your events" to `/add-events`, with a small "message us on WhatsApp" link under it. "Sign in" stays. The sign-in-to-sell-tickets button may stay if it does not start a second set-up. -- src/pages/ForOrganisers.tsx
4. Raffle band "List your night" becomes "Add your events" to `/add-events`. -- src/components/raffles/RaffleInfoBands.tsx

Links that open /for-organisers (header "Sell tickets", footer and menu "For organisers") stay: that page now leads to the door. Leave the "Organisers" directory links, the "Tell us" listing form and team invites alone.

### Part 2: signed-in and sign-up (switch on)
5. A person with no organiser page who would land on the organiser Welcome or the old organiser home goes to `/add-events` instead: the sign-up choice "Organiser", the launch link with `userType=organiser`, the hand-off from `/account/o`, the sign-in landing for an open request. Do it in `newOrganiserLanding` and its callers, whether or not organiser P3 is on. -- src/lib/auth-otp-routing.ts
6. A typed or saved `/account/p3/start` redirects to `/add-events` (replace, keep the query). First grep who links there: if a person who already has a page uses it, keep their way working and say so. -- src/modules/organiser/p3/shell/P3Routes.tsx
7. The dancer home panel "I organise events" becomes a link to `/add-events` for a person with no page. -- src/components/account/DancerHome.tsx
8. An account with an unfinished dancer profile that taps any entrance reaches `/add-events` without passing the finish-profile screen. Change the account routing only as far as that needs. -- src/lib/accountRouting.ts
An organiser who already has a page still reaches their organiser home from every entrance, with no second set-up.

## Files
The files named above, their tests, and docs/handover/organiser-doors-entrances.md. Another file is allowed only if an entrance cannot move without it; say why in the handover.

## Tests required
- A table test of every entrance in the inventory: switch off = main's target and label; switch on = the door.
- Signed out, no page, one page, open request, unfinished dancer: where each lands.
- No redirect loop between `/add-events`, the old Welcome and the organiser home, including when the organiser home read fails or is slow.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- signed out: entrances open the door, which asks for the email itself.
- no signal: n/a for links; a failed home read must not send an existing organiser to set-up.
- reload or back: Back from the door does not bounce forward again (redirects use replace).
- second save: n/a, nothing is saved.
- account type: dancer, organiser with a page, new account, unfinished dancer.
- off or not loaded: switch off as main; data not loaded yet = wait, do not guess "no page".

## Do NOT touch
The door's own screens, the organiser p3 screens (only the one route above), the dancer app shell and screens (report that entrance if it needs a change), profile photo files, auth routing files not named here, supabase/**, workflows, calendar files, the prototype folder.

## Done when
- Pushed to claude/organiser-doors-entrances with a PR open.
- The handover holds a "PR body" block built from the repo template: the inventory table, "## Verified on real data", "## Phone QA", new words, and the per-job CI table.
- Tests green; every CI job step that applies has been run.
- The last commit subject ends with the [worker-done ...] marker.

If you run short of context: push what you have and write the handover first, saying which parts are done.
