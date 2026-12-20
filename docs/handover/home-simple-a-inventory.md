# Inventory: home-simple job A (jobs list + bell)

Written before the build from origin/main (bccfa67). Paths under `src/modules/organiser/p3/r4/` unless named.

## Job kinds (r4WaitingOf, `r4Model.ts:156`)
| # | Kind | Source line | Words | Destination (old WaitingList `R4Home.tsx:141-152`) | Covered in useR4Jobs |
|---|------|------|------|------|---|
| 1 | draft, no place | `r4Model.ts:161` | "Needs a place before it can go live." / Add place | eventEdit | yes |
| 2 | draft | `r4Model.ts:162` | "Still a draft. Dancers cannot see it yet." / Open | event | yes |
| 3 | live, no dates | `r4Model.ts:163` | "Live, but no dates coming up." / Add dates | eventAll | yes |
| 4 | no photo | `r4Model.ts:164` | "No photo yet. It is the first thing dancers see." / Add photo | eventDetails | yes |
| 5 | teacher invite not joined (flag organiserClassInvites) | `r4Model.ts:166-171` | "{name} hasn't joined yet" / Resend (in place) | none: resend runs in place, InviteReadySheet on success | yes (match words: curly apostrophe, short date) |
| 6 | class has no teacher (flag organiserNoTeachersCard) | `r4Model.ts:173-179` | "{class} has no teacher yet" / Add teacher | eventNight(series, occurrence) | yes |
| 7 | join request (editor only) | `r4Model.ts:181-184` | "{email} asked to join" / Answer | youTeam?answer= | yes, editor = owner or manager (real role, was hard-coded true) |

## Old WaitingList states (`R4Home.tsx:101-180`)
| State / option | Line | Covered |
|---|---|---|
| heading "N things waiting for you" | 158 | bell replaces it on match Home; non-match Home unchanged |
| row list, capped 5 | 160-170 | bell cap 5 |
| "N more on Events" link | 173 | bell "and N more" (spec 13) |
| Resend busy (button disabled) | 166 | yes, plus "Sending..." word and all Resend rows disabled (no double send) |
| Resend error under the row | 167 | yes |
| join-request read error + Try again | 173-175 | yes: any jobs read error shows the error line + Try again, no pip |
| InviteReadySheet after resend | 177 | yes (rendered by the bell) |
| `short` mode (drafts left out, short words) | 135-140 | short words kept; drafts now IN the list (brief: seven kinds) |

## R4Header (`R4Shell.tsx:57`)
| Version | Line | Covered |
|---|---|---|
| switchPillV2+switchSheetV2+dashboardSwitchR4: calendar link, "Organiser", To do badge, Switch pill | 64-92 | Home: replaced by R4HomeTopBar (bell instead of To do); other tabs untouched |
| old: page name switch link, To do badge, ProfileSwitcher | 93-115 | untouched (Home under matchHome with pill flags off still shows no header, as before) |

## Dancer bell (`src/modules/dancer-app/shell/DancerBell.tsx`)
| Behaviour | Line | Covered |
|---|---|---|
| aria-label with count, aria-expanded, aria-haspopup | 210-212 | yes |
| Escape closes | 175 | yes, focus back to the bell |
| outside tap closes | ~170 | yes (pointerdown outside) |
| badge hidden at 0 | 222 | yes |
| empty line / error line | 15 | yes (spec 12 words / own error line) |

Coverage: 7/7 job kinds, 8/8 WaitingList states, 2/2 header versions (one replaced on Home, one untouched), 5/5 bell behaviours = 22/22.

## A2 inventory (before editing, base 1f06f0b)

useR4Jobs call sites (the review BLOCK: two calls = two resend states):
- src/modules/organiser/p3/r4/R4Home.tsx:346 (hero jobs, refreshOnMount)
- src/modules/organiser/p3/r4/R4HomeBell.tsx:92 (R4HomeTopBar, second call)
- src/modules/organiser/p3/r4/__fixtures__/homeFixture.tsx:86 (fixture page)

jobs.resend / InviteReadySheet uses:
- R4HomeMatch.tsx:173-175 hero label / busy / run; :190 hero resend error
- R4HomeBell.tsx:31,37,39 bell row busy / error / disabled; :69 run; :83 InviteReadySheet (bell only -> hero Resend never showed the sheet)
- R4Home.tsx:177 InviteReadySheet in the old WaitingList (own mutation, flag-off and bell-off paths)
- v2/ClassInvites.tsx:217, v2/UnclaimedTeachers.tsx:62,105 (other screens, untouched)

After A2: one call, in R4JobsProvider (R4HomeBell.tsx), mounted once by R4Shell; hero (R4Home -> R4HomeMatch) and bell (R4HomeTopBar) read useR4JobsShared(); InviteReadySheet drawn once by the provider.
