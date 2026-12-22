# P499 inventory: screens that can meet a signed-in viewer with no dancer profile

Line numbers are on branch `claude/p499-setup-card`. "Card" = `SetupPromptCard`.

## Changed by this PR

| # | Screen | file:line | No-profile state before -> after | Other states (unchanged) |
|---|--------|-----------|----------------------------------|--------------------------|
| 1 | /account, /account/dancer | src/components/account/DancerHome.tsx:182, :212 | WhatsApp pill -> card, for dancers only. Organiser (`link`), unknown organiser (`hidden`, failed check): WhatsApp kept at :218 | loading, signed out, unfinished, complete |
| 2 | Teacher area check | src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx:207 | WhatsApp link -> card | loading, unfinished form, area |
| 3 | GoingButton (festival cards on /festivals, src/pages/FestivalHubGoing.tsx) | src/modules/going/GoingButton.tsx, goingState.ts:332 | WhatsApp big button -> set-up button only (the compact form of the card, a later commit on this branch), reason line kept | signed out, guest, unfinished, going, ended, cancelled, not live, errors, loading |
| 4 | Rating gate (event page, My Attendance) | src/components/LevelRatingPrompt.tsx (GateNotice), src/lib/profileCompletion.ts (ratingGate) | WhatsApp link -> lazy card, reason line kept | signed out, unfinished, complete, check failed |

## Already offers set-up (no change)

| Screen | file |
|--------|------|
| Event page Going box: own "Set up" popup, never WhatsApp | src/modules/event-page/bento/blocks/RsvpBlock.tsx:151 |
| /app Home, Me, Page, Options, Onboarding (both) | src/modules/dancer-app/screens/*  (card) |
| Class join, organiser invite join, organiser sheets, raffle win | ClassJoinPage.tsx, JoinScreens.tsx, OrganiserSheet.tsx, PersonFlow.tsx, RaffleWin.tsx (card) |
| Teacher / DJ area blocked state ("Finish your dancer profile") | src/modules/areas/shared/BlockedState.tsx:13 |
| /finish-profile (where the card leads) | src/pages/FinishProfile.tsx:308 |

## GAPs (found, not changed: outside the brief)

| Screen | file:line | What a no-profile viewer sees |
|--------|-----------|-------------------------------|
| Reminder banner, most site pages (event page included) | src/lib/profileCompletion.ts `bannerModel` | "Message us on WhatsApp" only. Can sit above the new card. |
| /finish-profile "contact" outcome | src/modules/setup-profile/SetupProfileScreens.tsx:214 | WhatsApp; the server says it cannot set up here |
| /app/home claim card (brief: leave) | src/modules/dancer-app/screens/home/claimCard.tsx:59 | WhatsApp |
| Organiser opening /account/dancer | DancerHome.tsx:218 | WhatsApp (kept on purpose) |
| "Teach this" on the schedule | src/modules/event-page/bento/blocks/schedule/TeachThisButton.tsx:74 | "Add teaching" link to /app/me |

## Not a WhatsApp instruction

| Screen | file:line | Note |
|--------|-----------|------|
| Account settings, hide profile | src/pages/AccountSettings.tsx:352 | "nothing to hide" |
| My Tickets / /app shell tab lock | src/modules/tickets/MyTicketsPage.tsx:222, DancerAppShell.tsx:86 | lock state only |
| /app/me stuck state (profile mismatch / layout C) | src/modules/dancer-app/screens/me/MeScreen.tsx:103 | behind the card at me/ui.tsx:71 |

## Coverage

Places found: 4 to change + 5 rows already offering set-up + 5 gaps + 3 with no instruction = 17 rows. Places changed: 4.

## Handover

- Done: rows 1-4, tests, inventory. Left: the gaps above, if the owner wants them.
- Row 1 is mostly a fallback today: `/account` and `/account/dancer` sit behind `DancerProfileGate`, which sends a no-profile person to `/finish-profile` first.
- Walk at 390x844 (mocked browser database calls): teacher area on the real route, tap reaches `/finish-profile?returnTo=%2Faccount%2Ft`; dancer home, going button and both rating notices mounted in a throwaway harness. 46px button, no sideways scroll.
- Not verified: a real no-profile account; offline tap; perf budget scripts (they fail the same way on a local build of main); full unit suite (94 related files, 2781 tests, passed); on top of 3c39895 (two commits by another session): tsc 0 errors, 94 files / 2781 tests passed. PR #3529.
