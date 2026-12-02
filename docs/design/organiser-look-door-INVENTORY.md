# Inventory: door, guest list and raffle in the new look (flag organiserLookNight)

Keeps = same control and words in the new look. Moves = same control, new place. Drops = none (nothing is dropped).
V2 keeps every `data-testid` of the old screen. Files are in `src/modules/organiser/p3/r4/` unless noted.

## R4GuestList.tsx + r4GuestListModel.ts
| # | What | file:line | New look |
|---|------|-----------|----------|
| 1 | Section, label "Guest list" | R4GuestList.tsx:30-31 | Keeps (card heading) |
| 2 | Loading line (`GUEST_COPY.loading`) | :26 | Keeps |
| 3 | Error + Try again (refetch, role=alert) | :20-24 | Keeps, link-style 44px button |
| 4 | Hidden when `not_allowed` | :28 | Keeps (returns null) |
| 5 | No night line | :32 | Keeps |
| 6 | Empty line "No tickets yet" | :33 | Keeps. GAP: says nothing to do; V2 adds the "Share this night" hint is NOT added (no new promise) |
| 7 | Chips All / In / Not yet with counts, aria-pressed | :37-42 | Keeps as 44px pills |
| 8 | Chip-empty line | :44 | Keeps |
| 9 | Row: name, "N ticket(s), type", status "In hh:mm" / "Not yet" | :45-56 | Keeps as bare rows; status as pill (in = #e2f4ea/#17663f, other = #fde8dc/#8a3510) |
| 10 | Truncated line | :60 | Keeps |
| 11 | Big number "in of all" | not drawn today (chips only) | GAP: mockup draws it. Uses chip counts (In, All), same numbers as the chips |
| 12 | Door scanner button | not on this screen (Night page has "Open door scanner") | GAP: mockup draws it. Link to `P3_PATHS.eventDoor`, same route as the Night page |
| model | guestViewOf, filterGuests, chipCounts, guestRowOf, GUEST_COPY | r4GuestListModel.ts | Unchanged, reused |

Check in, Undo, Search, add a guest: NOT on this screen. They live on the door scanner
(`door/DoorScreen.tsx` with `r4`, flag ticketDoorCode for per-row Check in). Not restyled here (see below).

## R4Raffle.tsx + r4RaffleModel.ts
| # | What | file:line | New look |
|---|------|-----------|----------|
| 1 | Back link "<- name" + h1 Raffle | R4Raffle.tsx:98-102 | Keeps |
| 2 | SeriesSwitchCard (flag organiserRaffleLive) | :103 | Moves: shared part, left as is inside the V2 frame (it has its own look; GAP, shared with other screens) |
| 3 | "name, day" line | :104 | Keeps |
| 4 | ComingSoonRaffle (flag off) | :105 | Keeps (shared part) |
| 5 | No night line | :106 | Keeps |
| 6 | Loading skeleton | :67 | Keeps (inline skeleton) |
| 7 | Error + Try again | :69-74 | Keeps |
| 8 | No-access line | :76 | Keeps |
| 9 | None line | :79 | Keeps |
| 10 | Step track Open/Entries/Closed/Winner (done/now/next) | :20-27 | Keeps as a bar track |
| 11 | Entered tile | :33 | Becomes the big number (72px) |
| 12 | Winner tile | :34 | Keeps as big name |
| 13 | Locked card (title, body) | :36-41 | Keeps |
| 14 | Story card | :42-46 | Keeps |
| 15 | Privacy line | :47 | Keeps |
| 16 | Pick the winner (always disabled) + why | :48-51 | Keeps, quiet disabled button + reason |
| 17 | Action button (open / close / message), disabled + why, opens RaffleSheet | :52-60, :80-85 | Becomes the one big button; enabled/disabled and why unchanged. RaffleSheet (the confirmation) unchanged |
| model | r4RaffleOf, RAFFLE_COPY, lockedTitle | r4RaffleModel.ts | Unchanged |

## R4DoorInvite.tsx + r4DoorInviteModel.ts
| # | What | file:line | New look |
|---|------|-----------|----------|
| 1 | Back "<- Team", title "Door invite link" | :86-87 | Keeps |
| 2 | Loading skeleton / error + Try again | :90-96 | Keeps |
| 3 | Intro line | :98 | Keeps |
| 4 | Night picker (select, only when many events) | :100-110 | Keeps as a row, native select kept (44px) |
| 5 | Copy door invite link (disabled with reason, "Making the link...") | :113 | The one big button |
| 6 | Why line (alert on failure) | :114 | Keeps |
| 7 | Try again for the night read | :115 | Keeps, quiet button |
| 8 | Link card: URL, access ends, one-use note, copied / copy-failed status | :118-123 | Keeps |
| 9 | Share (navigator.share, else copy) | :124 | Keeps, quiet button |
| 10 | Facts (access ends, names only) | :128 | Keeps |
| 11 | "See what door staff see" link | :134 | Keeps as a row |
| logic | copyWhenReady, mint on tap, onShare, forEvent guard | :14-82 | Unchanged, runs before the flag branch |
| model | r4DoorInviteOf, R4_DOOR_INVITE_COPY | r4DoorInviteModel.ts | Unchanged |

## Door scanner page (route `events/:seriesId/door`)
`door/DoorScreen.tsx` (699 lines, camera, scan gate, undo, toast, own css `r4door.css`). The brief sizes this work at about 380 lines
and lists three new components; the scanner is a camera screen with its own r4 look and its own test suite. NOT wired in this PR.
GAP / follow-up: a scanner V2 needs its own brief. The guest list V2 links to it unchanged.

## Review fixes (PR #2700 review r1)
- M1: guest list gets an `embedded` prop (R4NightV2 passes it): no 72px number, no scanner button, one 16px "N of M checked in" line. Standalone route unchanged. Test: one 72px number and one orange 52px button on the whole night page, tonight and upcoming.
- M2: V2 big number and line use server `inCount` / `totalCount` when both are present, else `chipCounts(rows)`. Model untouched.
- Nit 1: empty face adds "Share the night to sell tickets." (V2 only).
- Nit 3: door invite night picker moved back above Copy and the link card.

## Coverage
Controls and states listed: 12 (guest list) + 17 (raffle) + 11 (invite) = 40. Kept or moved: 37. GAPs (mockup draws, code does not, added as rows):
2 (big number, scanner button). Left on the old look on purpose: 1 shared part (SeriesSwitchCard) + the scanner page. Dropped: 0.
