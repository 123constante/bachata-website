# Brief: Tonight page redesign (party chat + dance partner)
Brief-version: 2
Branch: claude/party-tonight-page
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 1500 lines
Line budget is tight: reuse, keep tests table-driven. If the drawn screen cannot be built inside it, finish anyway and give the real count and why in the PR.
Design: docs/design/party-tonight/spec-tonight.md (on this brief branch)

## Goal
The new Tonight page: join tonight's group chat, see who wants a dance partner, then a compact event list.

## Inventory first
Before code, read docs/design/party-tonight/INVENTORY.md and put a coverage count in the PR body (items on the live page: kept / replaced / removed). The mockup is newer than the inventory: where they disagree the mockup wins.

## What main lacks
- join, partner box and See who panel on Tonight -- grep: get_tonight_meet_v1

## Where to read (all on this brief branch, `git fetch origin brief/party-tonight-page`)
- docs/design/party-tonight/mockup.md: the frozen HTML (owner said "build this"). Exact CSS, copy and every state.
- docs/design/party-tonight/spec-tonight.md: 16 `# Spec: tonight/<case>` sections with boxes, fonts, colours. 628 KB: grep, read slices only.
- Build from these, not from this description. Match at 390x844; nothing spills sideways at 320. Made-up data in the mockup is not data to ship.

## Database (already live, admin migration 20270328100841)
- `get_tonight_meet_v1(p_city_id)`: anon + signed in. Returns {date (London), joined_count, chat_open, paused, full, mine{state none|joined|open|left|banned, chat_id, other_city}, partner{count, me_looking, faces[max 5]}}. After midnight state open can be last night's chat.
- `get_partner_seekers_v1(p_city_id)`: signed in. {allowed, rows[{dancer_id, first_name, avatar_url, goals, role, dance_role, styles, me}]}, caller first. role = the role they seek. Profile link /dancers/<dancer_id>.
- Join `register_party_interest_v1`, leave `leave_party_date_v1`: reuse the existing client (modules/dancer-app/screens/nights/partyChatApi.ts). Open chat route /app/party-chat/<chat_id>.
- The city id for the page's city (slug) is needed; use the existing city lookup. Unknown city = London. Same city as the event list.

## Files
- src/pages/Tonight.tsx
- src/components/tonight/ (new: join box, partner box, See who panel, data reads, join memory, css)
- src/components/tonight/NearMeCta.tsx (delete; also useGeolocation / haversineKm only if nothing else imports them)
- src/pages/__tests__/Tonight.test.tsx and new tests beside the new files
Keep the export `programSessionItems` (a test imports it). app/routes/tonight.tsx and the London "this week" list stay.

## What to build
1. Title, layout and compact event list as drawn. Near me, Parties and Classes filters removed. The old intro paragraph (Google reads it) stays, small, under the list, without the Near Me sentence. Keep the list behaviours: cancelled marked, "On now"/"Starts in", course lines, impression tracking, event links with occurrence.
2. Join box. Signed out: number only. "Join the chat" signed out goes to sign in / sign up and comes back to Tonight already joined, once: remember the tap on the device for 2 hours, keeping the date tapped (pattern: modules/going/goingIntent.ts). Saved date refused as not_today: show the button again. Signed in with no dancer profile (organiser-only too): the profile questions first, then joined. Reload or Back never joins twice.
3. States: joined (Leave works before opening), open ("Open the chat"; a new joiner after opening goes into the chat), left, banned (show a reason), paused and full (said before sign-up, no dead button), already in another city that date (say so). Errors use the app's words: "This chat is full right now.", "Party chat is paused for a little while. Try again later.", "Couldn't join. Try again."
4. Partner box and See who (panel on Tonight). Signed out: number only; See who goes to sign in, returns to Tonight, panel closed. Signed in not looking: number only; See who opens the "say you are looking" panel. "I'm looking"/"Say you are looking" opens the lazy `screens/partner/PartnerStepOverlay.tsx` (props start 'question'|'sheet', backLabel, onSaved(looking), onClose; which `start` follows the drawn cases). No dancer profile: questions first, then the same return. Saved yes: back on Tonight with the list open. Closed without saving: not looking. Looking: faces in the box, list with photos, each row what they want (older rows with no kind/role fall back to role and style), tap goes to the profile, Back returns. No "Change" and no "Stop looking" on Tonight. One: "1 dancer"; only you: "You are the only one so far."
5. emitProfileView on the clickable profiles (.claude/rules/data-contracts.md).
6. A failed or offline event load never shows "no events". No events tonight: no line-up section, both boxes still work. A failed join/partner read: join box shows the standard retry, partner box hidden; the list still shows. These reads never block the list or the server render.
7. Tests: every state above, double tap sends one join, sign-in round trip joins once, expired memory, not_today, save failure message.

PR body "## Verified on real data": 2026-12-30 prod: London joined 2, partner 31; 46 looking, 399 No, 35 visible lookers, 5 looking with no role.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*. Dancers page unchanged. If the sign-up return cannot work without a change outside Files, make the smallest one and name it in the PR.

## Six situations (build and test each; the reviewer ticks each)
- Signed out: number only, Join and See who go to sign in and return.
- No signal: standard retry, button usable again, nothing lost; never "no events".
- Reload or Back: state comes from the server; no second join; an open panel or step closes on Back.
- Second save: double tap sends one join or leave.
- Account type: organiser-only and no-profile accounts get the dancer questions on the same account; banned sees the reason.
- Off or not loaded: paused says so; while loading, no button that guesses a state.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
