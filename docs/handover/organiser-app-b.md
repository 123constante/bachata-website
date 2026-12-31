# Organiser app, job B: handover (PARTIAL)

Branch `claude/organiser-app`, PR #3950 (opened by the bot; still has the stub body). Brief: `docs/briefs/BRIEF-organiser-app-b.md` on `brief/organiser-app`.

## Done (brief items 1-4)
- New screens in `p3/app/`: OrgMoneyScreen, OrgRefundsScreen, OrgMoreScreen, OrgTeamScreen, OrgAddScreen; `useRefundAsks.ts` feeds the bell, Money and Refunds.
- Routes: `/money`, `/refunds`, `/you`, `/you/team`, `/you/team/add`. Today's full team screen is at `/you/team/all` (`?answer=` still lands there).
- `team/useAddSomeone.ts` holds the add and invite-link logic; both Add screens use it.
- "Settings" link and person-icon Switch on Events: changed in code, not yet seen in a browser.
- One load-error state (`LoadError` in `app/parts.tsx`), worded as the spec.

## Open, in order
1. Item 5: walk every case in cases.json side by side at 390x844 and 320, no match flags. NOTHING has been looked at in a browser in this job.
2. Item 8: `npm run build`, `npm run lint`, `npm run test:e2e`, `npm run test:e2e:p3`. None run in this job. Job A listed walk-p3-create-kinds, walk-p3-w4b-onboarding and walk-p3-w4b2-page as red on main too.
3. Item 6: the admin migration was not readable (no access to bachata-admin-11april), and the live functions have none of the new keys (checked 2026-12-31). `data/home.ts` still uses job A's assumed shapes.
4. Item 7: files nothing routed imports any more (only tests or fixtures do): p3/r4 R4Home, R4HomeMatch, R4HomeV2, R4HomeMore, r4HomeV2Model, R4Events, R4EventsV2, DraftsBox, DetailsRow, usePaidTicket; p3/dash/homeClock; p3/you/YouScreen; p3/tickets/a/clockState; home/homeView; jobs/homeJobs. Not deleted. Many tests hang off them; read each before removing.
5. Paste the body below into PR #3950 (needs `gh api`, which this worker was told not to run), after updating it with 1 and 2.
6. Independent review, deep: this touches refunds and team access.

## Known gaps
- A refund ask on an any-night ticket has no night, and `organiser_refund_requests_v1` is per night, so it would not be listed. 0 asks exist today; 32 ticket types are any-night. Needs a server read.
- With `organiserTeamR2` off, a door helper's row opens the older Person screen, which may not know them.
- People coming search is not kept on reload.

## Checks
- full unit run: 48847 passed, 18 failed. 17 fail the same way on clean main here (5 files: 4 live-database contract tests and integrityCouldNotRun); signupSource failed once and passed on a second run.
- tsc run on the final code commit: 0 errors in branch files.
- check-knip, check:dancer-area-isolation, check:mojibake: pass.
- eslint on the new screens: 0 errors.
- pre-commit and pre-push hooks did not run here: git skipped them because they are not marked executable.

## PR body, ready to paste

Organiser app: jobs A and B on one branch. The new bar (Events / Money / More) and its screens replace today's Home, Events, Tickets and You tabs. No feature switch: undo = revert this PR. PARTIAL: the browser walk, the e2e runs and the old-component clean-up are still open. Do not merge.

## Wired (job B)
- Money (`/account/p3/money`, owner only): refund asks, payouts, one row per night that sold (upcoming first, then past), buyer list download. No all-events total.
- Refund requests (`/account/p3/refunds`): opened by the bell and by Money. Refund and Decline use today's commands; all buttons are off while one is sending.
- More (`/account/p3/you`), Team (`/account/p3/you/team`), Add someone (`/account/p3/you/team/add`). Today's full team screen moved to `/account/p3/you/team/all`.
- The Settings link is gone from Events, and Switch is drawn as the word "Switch".

## Not wired, or different from the drawing
- Money rows also show the date, because rows are nights (D3). "No ticket money yet" is added (D4).
- Buyer names are first names only: that is all the server sends.
- "Find them by name" is off for Door: door people join by a one-night link.
- Extra rows: Account (More), Invites and recent changes (Team), so no screen is lost.
- The Settings sheet is no longer reachable from Events. The page name is still edited on My public page.
- An ask on a ticket that is good for any night has no night id, and the server read is per night, so it would not be listed. There are none in production today.
- The new server keys (`home_cancelled_nights`, `end_date`, `day_offset`) are still assumed shapes: the admin repo was not readable, and the live functions do not have the keys yet.

## Six situations
- Signed out: the existing sign-in guard wraps every new address.
- No signal: "We could not load this", Try again. A failed refund or decline keeps the ask on screen.
- Reload or Back: each screen has its own address; the Add role and typed name are in the address.
- Second save: one lock per send on Refund, Decline, Add and download.
- Account type: manager and contributor get no Money tab, and Money / Refunds by address say only the owner handles money.
- Off or not loaded: loading state; absent server keys behave as today.

## Build rules
1 saves: orgAppB "asked twice, one send", "lands after the screen closed"; no version check (refund and decline take none). 2 n/a. 3 orgAppB "the read fails" (Refunds, Money), you.matrix "loading, then did-not-load"; not tested with a real delay. 4 orgAppB Money cases (none, past, 120 nights, any-night), Refunds window. 5 you.matrix, r4TabsYou, teamPageName. 6 orgAppB "the role and the typed name"; People search is not kept on reload. 7 n/a.

## Tests changed, and why
- you.matrix, P3Routes.boundary: the You hub is now More; head count moved to the Team rows.
- teamPageName.matrix: Add someone has a role pick and a name search, not a wall of faces.
- r4TabsYou, matchHomeShell.flag: Money has its own address; More and Team draw their own title.

## Tap table
| Button | Destination | new / OLD |
|---|---|---|
| Events, Money, More | the three tabs | new |
| Bell, or Money: N people want money back | Refund requests | new |
| Money: Payouts to your bank; More: Get paid | Get paid | OLD |
| Money: a night | that event's Tickets screen | OLD |
| Money: Download buyer list | CSV file (asks which event when 2+) | OLD file |
| More: Team | Team | new |
| More: My public page, My details, Account, Help | those screens | OLD |
| More: Go to the public site, Sign out | public site, sign-out sheet | OLD |
| Team: a person, Door link, Hand the page over | those screens | OLD |
| Team: Leave this page | Account (Leave is there) | OLD |
| Team: Invites and recent changes | full team screen | OLD |
| Team: + Add someone | Add someone | new |
| Event: Edit, Raffle, Check people in, Cancel this night | today's screens | OLD |
| Event: Tickets and prices, People coming, Who is in, Guest list, Past events | job A screens | new |
| Draft: Put it live, Delete draft | publish or the fix screen; delete sheet | new screen, OLD commands |

## Verified on real data
- Shapes surveyed: production, counts only. 4 events have sales; orders are 40 paid, 2 refunded, 13 expired; 0 refund requests ever; 32 ticket types good for any night; the longest series has 133 nights; no series has over 100 recent or coming nights.
- Checks run: full unit run: 48847 passed, 18 failed. 17 fail the same way on clean main here (5 files: 4 live-database contract tests and integrityCouldNotRun); signupSource failed once and passed on a second run; tsc 0 errors; check-knip, dancer-area isolation and mojibake pass.
- NOT verified: the new screens against live data, e2e, npm run build, the full lint chain, the new server keys.

## Phone QA
- Sizes checked: 390x844 and 320 NOT checked in a browser yet.
- Walked: nothing in this job; unit tests only.
- Not verified: every case in cases.json side by side, and sideways spill at 320.
