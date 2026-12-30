# Tonight page: inventory (live page, read 2026-12-30)

Source of the live page: `C:\dev\Website\src\pages\Tonight.tsx` (routes `/tonight` and city paths).
Nothing in the app was changed. The mockup is `tonight.html` in this folder; its checks are `tonight.checks.json`.

## 1. What the live page shows today

| # | Thing on screen | Live wording | Source file | Kept in mockup |
|---|---|---|---|---|
| 1 | Site header (phone, nav v3): search, logo, menu; row of Raffles, Dancers, Community, Profile; thin amber line | "Raffles", "Dancers", "Community", "Profile" | `src/components/GlobalHeader.tsx`, `src/components/NavV3Bar.tsx` | Yes, all looks |
| 2 | Hero title | "What's On" (white) + "Tonight" (amber) | `Tonight.tsx`, `src/components/PageHero.tsx` | Look 1 keeps the words; Looks 2 and 3 say "Tonight" |
| 3 | Background | black with red and blue blurred pulsing blobs | `Tonight.tsx` | Replaced (new style) |
| 4 | Intro paragraph | "What's on for bachata dancers in {city} tonight - socials, classes, warm-ups and after-parties happening in the next few hours. Use Near Me to sort by distance, or browse the full parties listing and classes." | `Tonight.tsx` | Dropped as a paragraph. **Search engines read this text: decide before build whether it stays lower on the page.** |
| 5 | Link to parties | "parties listing" (underlined, in the paragraph) | `Tonight.tsx` | Yes: "Parties" button with arrow |
| 6 | Link to classes | "classes" (underlined, in the paragraph) | `Tonight.tsx` | Yes: "Classes" button with arrow |
| 7 | Near me button | "Find events near me" / "Sort tonight by distance" | `src/components/tonight/NearMeCta.tsx` | Yes: "Near me" |
| 8 | Near me, working | "Finding you..." / "Waiting for your location" | `NearMeCta.tsx` | Not drawn (standard loading) |
| 9 | Near me, on | "Sorted by distance from you" + "Clear" | `NearMeCta.tsx` | Yes |
| 10 | Near me, refused or failed | "Not now. Tap Near me whenever you want distances." / "Couldn't find you in time. Try again, or step outside for a better signal." / "Location needs a secure connection." / "Location is off for this site. Open Settings > Apps > Safari > Location and set this site to Allow, then refresh." / "Couldn't get your location. Check your browser's site permissions." + "Try again" | `src/lib/geo/denialCopy.ts`, `NearMeCta.tsx` | Not drawn (keep live wording) |
| 11 | Nearest line (only when sorted) | "Nearest tonight: {event} ({km} km)" | `Tonight.tsx` | Yes |
| 12 | Event card, whole card opens the event | aria "Open {event}" | `Tonight.tsx` | Yes, whole row tappable |
| 13 | Event flyer picture (dimmed when cancelled) | n/a | `Tonight.tsx` | Yes, small flyer |
| 14 | Countdown badge | "Starts in {h}hr {m}min" / "Starts in {m}min" / "Starts in <1min" | `Tonight.tsx` | Yes |
| 15 | Live badge | "On now" (red, pulsing) | `Tonight.tsx` | Yes |
| 16 | Distance badge (only with location) | "{km} km" | `Tonight.tsx` | Yes |
| 17 | Cancelled strip | "Cancelled" + reason, or "Event cancelled by organiser" | `src/modules/event-page/bento/blocks/CancelledRedStrip.tsx` | Yes; name struck through, countdown hidden |
| 18 | Event name | {name} | `Tonight.tsx` | Yes |
| 19 | Venue line | {location}, fallback "Location TBD" | `Tonight.tsx` | Yes |
| 20 | Time rows | "Class {from - to}" (blue), "Party {from - to}" (pink), "Performance" fallback (yellow) | `Tonight.tsx` | Yes |
| 21 | Changed time | old time struck through next to the new one | `Tonight.tsx` | Yes |
| 22 | Organiser | "Hosted by {organiser}" | `Tonight.tsx` | Yes |
| 23 | Order of events | by start time; by distance when Near me is on | `Tonight.tsx` | Yes |
| 24 | No events, London | "No events tonight" + "There are no events scheduled in your city tonight. Check back later or browse the parties listing." | `Tonight.tsx` | Reworded: "Find your next event" + Parties and Classes buttons |
| 25 | No events, other city | "No events tonight", "Coming soon", "Nothing listed in {city} yet. Run a night or know a teacher?", button "Tell us" (form; "Loading…") | `Tonight.tsx`, `src/components/listing/EmptyCityNote.tsx` | Not drawn (example city is London); keep "Tell us" |
| 26 | This-week list (London `/tonight` only) | "Bachata in London this week"; rows "{event}" + "{venue} · {day, time}"; empty: "Nothing listed in this window just now — browse the Tonight page for what's on next." | `src/components/seo/LiveEventsSection.tsx` | Yes |
| 27 | Loading state | none: the list starts empty, so the "No events tonight" box can flash | `Tonight.tsx` | Use the standard loading design |
| 28 | Error state | none: a failed load looks the same as no events | `Tonight.tsx` | Use the standard error design |
| 29 | Site footer (gold): Find events, By day, Organisers, Connect, "© 2026 Bachata Calendar" | as listed | `src/components/layout/GlobalFooter.tsx`, `src/lib/contactLinks.tsx` | Yes, all looks |

There is no party chat and no dance partner block on the live Tonight page.

## 2. Party chat: where it lives today

Only inside the dancer app, behind switches (`VITE_ENABLE_PARTY_CHAT`, `VITE_ENABLE_PARTY_WEEK`; off by default in code, live values not checked).

| Thing | Live wording | Source file |
|---|---|---|
| Invite | "Meet dancers tonight", "Join the group chat. It opens when 7 dancers are in.", "Count me in" | `src/modules/dancer-app/screens/nights/PartyQuietRow.tsx` |
| Joined | "✓ You're in tonight's chat", "Opens when 7 dancers are in.", "We'll email you when it opens.", "Only chat members see your name.", "Leave {day}" | `PartyQuietRow.tsx` |
| Count | "{n} more to open" / "Waiting for 7"; "{joined} of 7 joined" | `PartyQuietRow.tsx`, `nights/partyWeekApi.ts` |
| Open | "Tonight's chat is open", "Open the chat", "Only chat members see your name. Mute or report anytime." | `PartyQuietRow.tsx` |
| Closed | "This night's chat has closed for you." | `PartyQuietRow.tsx` |
| Older card | "Pre-party or after-party tonight?", "You're in · {city}", "Party chat is open · {city}", "Open chat" | `nights/PartyChatCard.tsx` |
| Errors | "This chat is full right now." / "Party chat is paused for a little while. Try again later." / "Couldn't join. Try again." | `PartyChatCard.tsx` |
| Rules | opens at the 7th joiner for the same city and date; closes 12:00 London time the next day; joining needs sign-in **and** a dancer profile | admin migration `20261123012324_party_chat_s0a_v1.sql`, `nights/partyChatApi.ts` |

The per-event "Group chat" link on event pages (`src/lib/groupChat.ts`, `GroupChatBlock.tsx`) is a different feature.

## 3. Looking-for-partner data: where it lives today

- A yes/no on the dancer's own profile: `looking_for_partner`, with `partner_search_role` (Leader / Follower) and `partner_search_level` (Beginner / Improver / Advanced / Pro), in `dancing_role_details`.
- Set in sign-up (`NeonPartner.tsx`, `modelV3.ts`) and saved by `saveMyDancerProfile.ts`.
- Read publicly on the Dancers list (`src/pages/Dancers.tsx`, with first name, photo, city) and on the profile (`dancerPublicProfile.ts`, `DancerProfileGrid.tsx`: "⚡ Down to Practice!" / "Not right now").
- It is a standing profile setting. Nothing records "looking tonight".

## 4. Every new fact in the mockup: is there real data today?

| Fact on screen | Real data today? |
|---|---|
| Date "Thursday 31 December" and city "London" | Yes (today's date, chosen city) |
| Chat opens at 7, closes tomorrow 12:00 | Yes (fixed rules) |
| "4 of 7, 3 more opens the chat" shown to everyone | **No.** The count is never sent to a visitor. Only a signed-in dancer who already joined sees it, and only from 3 to 6. Needs a small database change (stored-data choice for the owner) |
| Filled blocks / seats / signed lines for others | **No** (same count). No names or faces of joiners are shown, and none exist for outsiders |
| "7 of 7, the chat is open" to someone not in it | **No** (today only members learn it is open) |
| "You're in", "We'll email you when it opens.", Leave, Open the chat | Yes, for a signed-in dancer with a profile |
| Join by a signed-out visitor → sign-in sheet | Sign-in exists; joining also needs a dancer profile today, so the step after sign-in is the profile |
| "5 dancers looking tonight" | **No.** Only "looking" on the profile exists, not per night. A real number today would be "dancers in {city} looking for a dance partner" |
| Row of faces and first names of those looking | Partly: photo, first name and city exist for dancers with the profile setting on; not "tonight" |
| Leader / Follower under a name | Yes (`partner_search_role`) |
| Dance style under a name (example "Sensual") | Yes (`favorite_styles`), when filled in |
| "Say you are looking" for tonight | **No** per-night action; the profile setting exists |
| "Create your profile" gate on a dancer | The rule is new; profile sign-up exists |
| Event rows, times, venue, host, cancelled, changed time, countdown | Yes (all on the live page) |
| "{km} km" and "Nearest tonight" | Yes, only after the visitor allows location |
| "Bachata in London this week" rows | Yes |

## 5. Update 2026-12-30: dark soft list look

`tonight.html` now shows one look (the list, dark soft style); the earlier three looks are kept in `tonight-3looks.html`. The dance partner block now says "5 dancers in London looking for a partner" with no "tonight" claim: real data exists for this (profile setting `looking_for_partner` + the dancer's city), so the "looking tonight" rows in section 4 no longer apply. The joined count for visitors still has no real data.
