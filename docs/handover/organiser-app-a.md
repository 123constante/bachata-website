# Organiser app, job A: handover (PARTIAL)

Branch `claude/organiser-app`. Brief: `docs/briefs/BRIEF-organiser-app-a.md` on `brief/organiser-app`.

## Done
- Bar is Events / Money (owner only) / More; Money = Tickets screen, More = You screen.
- New `p3/app/`: OrgEventsScreen, OrgEventScreen (views: tickets, people, whoin, past, guests), OrgDraftScreen.
- `/account/p3/events` redirects to `/account/p3`. Editor lives at `events/:id?edit=1`; `/edit` and `/night/:occ` still land on it.
- Optional server keys `home_cancelled_nights`, `end_date`, `day_offset` read; absent = as before. Their shapes are ASSUMED
  (cancelled: array of {occurrence_id, occurrence_date}); check against the server change before it ships.

## Open (next session)
1. Walk every spec case side by side at 390x844 and 320. Only Events (event day) and the bell were walked; only Events screenshot was looked at.
   On that walk a "Settings" link showed above the Events card and the Switch button drew as a person icon (flags off), unlike the spec.
2. Run `npm run build`, full `npm run test:unit`, `npm run test:e2e` (non-P3 list) and the whole P3 list.
3. Read-only shape survey on prod (not done).
4. Independent review (not done).
5. PR body tap table below; update as fixed.

## Known gaps against the brief
- Mockup words not in code: refunds use today's block ("Refund all"), not "Refund everyone".
- Switch sheet is today's ProfileSwitcher. "Guest list" names are not merged into People coming (they stay on the Guest list row).
- Left out of Events: When prompt, Stripe set-up cards, profile "answers left" row (Stripe cards still on Money).
- Bell refund asks open the event's tickets screen (job B builds Refunds).
- Home/Events old components (R4Home, R4Events and friends) are no longer routed; their tests still run. Delete in a later job.
- Extra rows the mockup lacks: "Orders and all ticket settings" (tickets view), "More settings" (only with editor v2 off).

## Tests changed, and why
Old bar/old hub assertions moved to the new behaviour: r4TabsYou (rewritten), r4Model.matrix (tab table), matchHomeShell.flag
(Home header cases replaced by "Events draws its own title"; the Design 2 top bar case removed with the bar),
you.matrix (tab name), flagOff (lazy import path), adminRoute and routes.flag (editor address), dashboard-switch-r4-p3 (header checked on Money tab).

## Failing on main too
walk-p3-create-kinds (admin), walk-p3-w4b-onboarding (4 cases), walk-p3-w4b2-page (logo): same failures on a clean origin/main here.
