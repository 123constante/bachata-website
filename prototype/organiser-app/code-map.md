# Organiser app: code map (2026-12-31)
Read from git origin/main only: Website 822aee8e0, admin a78d42829. No tests run; 3 read-only prod SELECTs (Mumbai series).
W = src/modules/organiser/p3/ . "NV" = NOT VERIFIED.

## 1. Routes and shell today
- Mount: src/components/AnimatedRoutes.tsx:314 `/account/p3/*` -> OrganiserP3Area (lazy, src/lib/homeChunks.ts:9-13; needs organiserP3 && SelfServe).
- Router W/shell/P3Routes.tsx: P3Shell :111-114 -> R4Shell; AuthGuard :128-179; tabbed routes from :134. index=R4Home, events, tickets, events/:seriesId(/edit,/tickets,/raffle,/in), came/:occurrenceId, you/{team,team/add,team/door-invite,handover,account,help,switch}, create. No tab bar: start, you/details, get-paid, events/:seriesId/door.
- Paths: W/shell/paths.ts:19 P3_PATHS (:43-49 you*), :107 acceptedInviteLanding.
- Shell: W/r4/R4Shell.tsx (r4TabOf :33, header :56, switcher :83/:104, R4Shell :118, root class :136, jobs provider :146, bell bar :151, <nav> :159). Tabs W/r4/r4Model.ts:9 (home,events,tickets,team), :14 (..,you).
- Mockup nav is Events / Money (owner only) / More: new tab set, role-aware; no Money route exists.
- Bell: W/r4/R4HomeBell.tsx (r4HomeBellOn :19, panel :48); list = W/r4/useR4Jobs.ts (r4JobsOf). Drawn on Home only today.
- Page switcher: src/components/account/profiles/ProfileSwitcher (+useProfileSides), lazy in R4Shell :21; W/you/switch route.
- CSS: W/theme/index.ts (order: p3, r4, door, r4door, eventShell, nightBody, nightHub, oneLook, week; a test pins the last two). Also r4/r4HomeMatch.css, r4EventsMatch.css. Light only.
- Guards/redirects: AnimatedRoutes :286-308 (/account/new, series, team, o/*), :320 /account/tickets/*, :349-351 door/join + /door/:seriesId; :262 /account/continue. Old P3 URLs must keep resolving (redirect events/tickets/team to new places). lib/accountRouting.ts:45 names '/account/p3'.

## 2. Mockup screen -> reuse -> missing
| Screen | Reuse (W/) | Missing / no current read |
|---|---|---|
| Events home (day, ordinary, after, none, two) | r4/R4HomeMatch.tsx (live Home) + r4HomeV2Model.ts; data/useP3Data useP3Home; dash/pastNights fetchDoorNight (in/expected, "came in"); dash/shareLinks; data/sessions useDateProgramme | Tonight classes: programme has no day (P914). "Coming up" rows/first-event message = new view code. |
| Home cancelled | organiser_night_refund_summary_batch_v1 (orders to refund, owner) | organiser_home_v1 sends no cancelled nights (SQL). |
| Load error / "Try again" | ui/StateKit | standard state only |
| Bell sheet | useR4Jobs + R4BellPanel (invite resend, no photo, other page's to-dos) | Refund asks are NOT in r4JobsOf: add from organiser_refund_requests_v1 (one night per call; D14: upcoming + past 14 days with sales). |
| Switch sheet | ProfileSwitcher; shared/profileProgress (missing details) | exact mockup rows ("Showing", "2 answers left", ADD Teacher/DJ): NV against ProfileSwitcher. |
| Event screen (+cancelled) | r4/R4Night.tsx + R4NightV2.tsx (rows Edit, Guest list, Raffle, Cancel via R4CancelSheetV2); r4/R4NightRefund.tsx ("Refund all", owner/admin); PastSheets | "Tickets and prices"/"People coming (count)" rows; mockup words "Refund everyone", "Stripe keeps its payment fee" not in code. |
| Tickets and prices | tickets3/TicketList + TicketEditor; setTicketStatus (modules/organiser/tickets/ticketsApi.ts:362, on_sale<->paused); ticketsBatch setTicketStatuses | "Stop selling tickets" = pause all: no button today, batch write exists. |
| People coming (search) | sheets/sheetsModel.ts personOf; ticket_door_list_v3 (first name + ticket type, cap 500) | search box new; "Guest list" names come from guest-list RPCs (merge); "On the door" kind: NV, no source found. |
| Who is in | sheets/WhoSheets.tsx + whoIsInOf (:47-60, already "N expected, M still to arrive") | none; link to door/DoorScreen. |
| Past events | r4/PastSheets.tsx PastEventsSheet; fetchNightCounts batch | cross-event list (today per series): new merge; series past-nights read per series; "came, tickets" from ticket_door_counts_batch_v1. |
| Draft | v2/GoLiveBar.tsx (useGoLiveCheck, "things left"); r4/DeleteDraftSheet + data/deleteDraft (organiser_delete_draft_v1, owner only = matches mockup) | standalone draft screen is new; publish command exists (below). |
| Refunds | tickets/RequestsBlock (askedLabel "asked 2 days ago"), RefundSheet, requestsApi (decline) | all-events list = N per-night reads merged. |
| Money (owner) | tickets/data useSummary -> ticket_sales_summary_v2 (one organiser read: per type seriesId, sold, gross, nights); SalesReport CSV; GetPaid | per-event total = group by seriesId (net of refunds NV). "Payouts to your bank" = Get paid; no payout date. CSV is "guest list" (rename "buyer list"). |
| More | you/YouScreen + youRows; modules/organiser/more (account); Help; team, public page, get paid, you/details | layout only; "Go to the public site" = R4Shell exit URL; sign out in account page (NV). |
| Team | r4/R4TeamR2.tsx (roles, door-until, hand over, door invite) | "Leave this page": NV. |
| Add someone | modules/organiser/team/AddSomeoneR2.tsx (Manager/Door, WhatsApp link, search) | "Copy link instead": NV. |
| New event | create flow unchanged | - |
Also: the live Events tab (r4/R4EventsMatch.tsx) merges into the home; Tickets tab goes (D5).

## 3. Server
- organiser_home_v1: body in 20270325230000_series_pause_return_v1.sql:2939, then PATCHED by 20270328100609_night_facts_wave_c_v1.sql (flyer, next city). The latest is the patched one: change by md5-pinned patch of the live def, not by copying 325230000.
  next_dates = lifecycle 'scheduled' AND occurrence_date >= v_today, LIMIT 3, no end date. `up` lateral uses the same start-date test.
- (a) cancelled in Coming up: SQL. Add a NEW key (e.g. cancelled_dates), do not mix into next_dates: data/home.ts:77 (next_dates[0]=base), shared/homeModel.ts:91-102, ticketModel.eventStartOf, TicketsEntry:223 assume today's shape.
- (b) P913: SQL + web. Keep a night while occurrence_date + max(program_day.date_offset_days) >= v_today (next_dates and `up`), send end_date; web filter W/r4/R4HomeMatch.tsx:92 `d.date >= today` must use end_date (also check r4HomeV2Model, R4EventsMatch:135, data/home nextUp).
- Programme read organiser_get_occurrence_programme_v1: baseline_prod_schema_v2.sql:75472 (no later redefinition found). Sessions come from _organiser_programme_sessions_p5_v1 / _rows_ (baseline; callers in 20270325110000).
- (c) P914: SQL needed. Session JSON has no day key. Smallest: add day_offset per session in the read (additive; rows fn is RETURNS TABLE, so a new column means DROP+CREATE, or join item->section->day in the read). Web then keeps day_offset = today - occurrence_date (R4HomeMatch:197-198). Website-only alternative via the series workspace programme: NV.
- (d) P915: SQL only. Prod now: festival, 3 day rows, only day 0 has an item; saved end = derived end = 2027-01-23 04:00. _p5_occurrence_program_end_v1 (baseline) takes max over timed ITEMS, so untimed later days are ignored; resync trigger trg_p5_sync_series_default_times is on program_item only, not program_day. Fix = rule for last day without times + trigger on day rows (body latest: 20261124233734 W2). OWNER/PLAN CHOICE: what end time an untimed last day gets (suggest last day 23:59 local). Correcting the saved row = stored-data change, snapshot first.
- Web-only: everything else (shell, screens, Money, bell refunds).
- Draft "Put it live": YES reuse. GoLiveBar.goLive (v2/GoLiveBar.tsx ~:79-105) sends lifecycleCommand('live') (+restartFromCommand) through useV2Save; blockers = series_go_live_check_v1.
- "Refund all" exists (door/refundData.ts:68, R4NightRefund). Publish/team/refund SQL: no change seen (NV beyond names).

## 4. Tests / CI that will break
- CI e2e builds with SELF_SERVE, P3, TICKETING (+photo order, onboarding, years) and NONE of the organiserMatch*/HomeV2 flags (.github/workflows/e2e-smoke.yml ~:108-141). So specs exercise the OLD flag-off screens. With D10 (no switch) the new screens show there too.
- Gated specs touching organiser URLs, recheck all: test:e2e dashboard-switch-r4 (.r4-progress/reason/title via dancer-home too). test:e2e:p3: dashboard-switch-r4-p3 (r4-header, /you/switch), walk-p3-wt-states (.r4-shell, Remove lands on Events), organiser-legacy-redirects (/you/team), p3-landing-redirect, p3-add-profile, p3-gate-sheet, p3-gate-overlays, walk-p3-golive, walk-p3-w4b*, walk-p3-create-kinds, walk-p3-series-pictures, walk-w3c-1-repeat, ticket-door-scanner.
- Not in either list (will rot, not fail CI): walk-r4-shell (asserts data-tab events/tickets/team), walk-r4-money, walk-p3-w0, walklist, gate-guard-1.
- Unit (vitest), bar labels/shell: r4/__tests__/r4TabsYou, r4ShellPicker, matchHomeShell.flag, matchHome.flag, matchStates.*, matchStates.partC, r4HomeV2.matrix, r4HomeSimpleB, r4HomeJobs*, r4Home{ClassesWeek,InviteResend,JobsBell,NoTeachers,TeachRequests}, homeFixture.flag, eventsFixture.flag, draftsBox.matrix, eventNameLink, detailsRowHome.flag, r4ResendSuperseded, r4Team.matrix; you/__tests__/you.matrix; consistency.matrix; components/account/profiles/__tests__/switchPillV2. (List from grep; individual assertions NV.)
- W/__tests__/flagOff.test.ts: pins the single `/account/p3/*` route, R1 `/account/o/*` block text, and the exact lazy imports of p3 (Home, Shell, Routes, 2 door pages). A renamed/new preloaded chunk breaks it.
- W/__tests__/p3Theme.contrast.test.ts: pins p3.css tokens, no rem/em, 44px tap, .p3-tab, import order (oneLook, week last), no !important. organiser/__tests__/emberContrast.test.ts: NV.
- scripts/check-p3-specs-not-skipped.mjs (architecture-guard.yml): new P3 specs must be listed and not skip. New chunks: perf-budgets.json (NV).

## 5. Proposed split: admin SQL first, then two web jobs on one branch
Admin job: one migration set: home_v1 (cancelled_dates, end_date), programme day_offset, end-time rule+trigger; DB tests. Web must tolerate the old shape until applied.
Web job A (shell, Events, event): W/shell/{P3Routes,paths}; r4/{R4Shell,r4Model,R4HomeBell,useR4Jobs,R4Home,R4HomeMatch,r4HomeV2Model,R4Events,R4EventsMatch,R4Night,R4NightV2,PastSheets,DraftsBox}; sheets/{WhoSheets,sheetsModel}; data/{home,sessions}; tickets3/TicketList; new draft screen (v2/GoLiveBar reuse); new CSS in theme; lib/homeChunks; AnimatedRoutes only if a redirect is needed; flag-off and gated specs.
Web job B (after A): new Money + Refunds screens (tickets/{data,requestsApi,RequestsBlock,RefundSheet,SalesReport,salesReportModel,GetPaid*}); More (you/{YouScreen,youRows}, modules/organiser/more); Team/Add someone (r4/R4TeamR2, ../team/AddSomeoneR2); Money tab wiring in R4Shell/r4Model/P3Routes; their tests.
Shared with other draw branches (PR file lists checked):
- #3803 when-is-it-draw: W/v2/{CancelNight,CancelReason,EditorV2,WhenIsItSheet,useWhenDates,whenIsIt.css,whenModel}, shared/selfServeApi.ts. Keep these out of A/B (selfServeApi: add-only if the new home keys need types; settle order).
- feat/walk-editor-one: W/new/*, W/v2/{EditorV2,DatesSheet,AddClassesPage,CoursePricePage,DateAsks,...}. draw/ticket-qr-link: no organiser src changes vs main.
- #3949, #3865, #3820, #3818, #3808, #3795, #3746: no modules/organiser src files (3865 is areas/*).
