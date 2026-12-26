# Brief: fix(home): failed load is not empty; tickets and the winner ticket stay (P740, P742, B61 B67)
Brief-version: 2
Branch: claude/hunt-w1-loadfail
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 12 files, 500 lines
Design: existing designs only (the page history-error box and the "didn't load" box)

## Goal
One shared readState helper: "empty" can only come from a successful reply, and a failed refresh never removes good data. First users: dancer home ticket card and winner door ticket.

## What main lacks
- No shared helper tells a failed read apart from an empty one -- grep: readStateOf

## Files
- src/modules/dancer-app/screens/home/homeRaffleWin.tsx
- src/modules/dancer-app/screens/home/raffleWinModel.ts
- src/modules/dancer-app/screens/home/RaffleCantCome.tsx
- src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx
- src/modules/dancer-app/screens/tickets/model.ts
- src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx
- src/modules/dancer-app/screens/home/__tests__/homeRaffleWin.test.tsx
- src/modules/dancer-app/screens/home/__tests__/raffleAfterWin.test.tsx
- src/lib/readState.ts (new)
- src/lib/__tests__/readState.test.ts (new)
- src/modules/dancer-app/screens/home/useMyRaffleWins.ts (new)

## What to build
1. Inventory first: re-read each bug below against current main before changing anything. Write each new test and see it fail on unfixed code.
2. Scope is ONLY readState + B61 + B67. The LATER lines in the notes are other jobs. Do not store door codes on the device. PosterHomePlain.tsx is an approved screen file: small additions only.

### Bugs (proved on main f6467ca1f)
- B61 present: src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx:54 takes only `view`, dropping `retry`. tickets/useTicketCard.ts:105 turns a failed my_tickets_v1 read (myTicketsApi.ts returns kind 'error') into {kind:'qr_error'}. Only 'tickets' and 'loading' are handled, so qr_error falls to 'Your next ticket lands here / Buy one on the calendar'. Second symptom, not in the report: with a going night, the `else if (night)` branch shows that night and hides the ticket failure. PosterHome.tsx:97, homeTicket.tsx:35 and TicketCard.tsx:230 do handle qr_error. The SQL is not at fault.
- B67 present: src/modules/dancer-app/screens/home/homeRaffleWin.tsx:191 does setCard(error ? null : ...) and setPick(error ? null : ...); the catch clears both too. Door Back (:83) calls onReload, which bumps tick and re-reads, so one failed re-read removes a good ticket. raffle_my_wins_v1 (latest definition: admin 20270327160243_raffle_after_win_v1.sql:1045) returns {ok:true,wins:[...]}, or raises when signed out, so the client can tell 'none' from 'failed'. parseMyWins also turns any unexpected reply shape into 'no win'.
- B62 present: Same class. Error shown although data is still held: me/ui.tsx:66, options/OptionsScreen.tsx:37, page/PageScreen.tsx:39, onboarding/OnboardingScreen.tsx:126, onboarding/OnboardingV3.tsx:402.
- B3 present: Same class. pages/Tonight.tsx:157 `data: rawEvents = []`, no isError; empty copy at :339 and :349. B2/B98 overlap: a disabled query also reads as empty.
- B4 present: Same class. components/EventCalendar.tsx:144 reads only data and isLoading; modules/home-map/cards/CalendarPanel.tsx about :67 defaults to [].
- B14 present: Same class. pages/VenueEntity.tsx:407 `const { data } = await supabase.rpc('calendar_events_dto')` drops error; empty copy at :657.
- B15 present: Same class. services/venuePublicService.ts:53 `if (error || !data) return null`; VenueEntity.tsx:523 then says 'Venue not found'.
- B16 present: Same class. pages/DJs.tsx:40, Videographers.tsx:43, Organisers.tsx:271, FestivalHub.tsx:95 all default to [] and ignore the list query's isError. Teachers.tsx:79 and Venues.tsx:589 already handle it.
- B108 present: Same class and same line as part of B16: pages/Organisers.tsx:271.
- B17 present: Same class. pages/Organisers.tsx:283, :299, :321 `if (error) return {}`, so the failure is cached as a success.
- B25 present: Same class, paused variant. pages/MyAttendance.tsx:121-128 tests only isLoading and isError; modules/going/useNightGoing.ts has no networkMode, so an offline paused read reads as zero.
- B32 present: Same class, order status. modules/tickets/ticketCheckoutApi.ts:41 and :44 return UNKNOWN_READING for any fault.
- B34 present: Partly this class. components/DiscountPartners.tsx:42 disables the query with no city; :90 returns null with no failed state. Its main cause is the missing city.
- B41 present: Same class, wrong reason. organiser/shared/components/EmailCodeProof.tsx:147 uses 'wrong_code' for every error unless `cream`.
- B50 present: Same class, lazy import. dancer-app/screens/onboarding/useLazy.ts has no catch and no failed state.
- B52 present: Neighbour: retry never re-runs. setup-profile/SetupProfileScreens.tsx:92-93 and the Try again handler after :180. I read the handler but did not run it.
- B56 present: Same class. components/account/HideSurnameCard.tsx:66 `read?.firstName ?? ""`; no read-error branch (only save.isError at :96).
- B63 present: Same class. dancer-app/gate/DancerAreaGate.tsx:48 treats 'error' like 'not allowed'; :59 redirects to /account.
- B64 present: Same class. lib/seo/useEntitySlugOrId.ts:80 returns null on error; :63 and :68 pass 'swallow'.
- B71 present: Same class, lazy import. raffle-win/profile/LanguagesStep.tsx:9 loads by import() with no catch. NationalityStep.tsx is a static import and is not affected, contrary to the report's fix note.
- B72 present: Same class, wrong reason. event-page/bento/modals/RaffleEntryDialog.tsx:288 fail(OFFLINE) for any server error.
- B76 present: Same class. pages/EraseGuestEntry.tsx:59 and pages/ExportGuestEntry.tsx:65 set 'invalid' on any RPC error.
- B78 present: Same class, save risk. organiser/p3/v2/NightBody.tsx:210-217 falls back to series defaults while the date detail is loading or failed.
- B81 present: Same class. organiser/p3/v2/PriceSheet.tsx:307-313 stays 'loading'; useStripe in p3/tickets/data.ts:45 gives state null on error, even when older data is held.
- B92 present: Same class. organiser/p3/v2/PeoplePickerScreen.tsx:78 `q.data ?? []`; none-found copy at :133 and :166, invite row at :136 and :177, no isError.
- B94 present: Same class, save risk. class-join/ClassJoinPage.tsx:91-98: any failure except no_profile leaves mine null, so the name is treated as empty.
- B95 present: Same class. class-teach/teachRequestsApi.ts:28 and :57 `catch { return []; }`.

### Fix
SHARED PATTERN: src/lib/readState.ts, pure, no UI, type-only imports.
ReadState<T> = idle | loading | failed {offline, retry} | ready {data, stale, retry}.
readStateOf(query), in this order:
1. data !== undefined -> ready; stale = isError or paused. A failed refresh never removes good data.
2. isError -> failed.
3. pending and paused -> failed, offline.
4. pending and not fetching (disabled query) -> idle, never 'empty'.
5. otherwise loading.

Rules: 'empty' may only be computed from ready.data. A read function throws on error; null or [] means the server confirmed none. Switches over kinds end in a `never` check, so a missed kind is a type error.

No new look: each area keeps its existing failed box (site RetryNotice, dancer poster box, organiser ErrorState).

B67: add useMyRaffleWins(userId) on React Query.
- Key ['raffle-my-wins', userId]; staleTime 0; retry false; networkMode 'always'; refetchOnWindowFocus false, because the function also runs raffle_sweep_no_shows_v1 (a write).
- Its fetch throws on an RPC error or a reply without a wins array. Keep accepting the bare-array shape the tests use.
- homeRaffleWin derives card and pick from ready.data and shows the existing 'didn't load' box only on failed. Delete the useState/useEffect loader.
- RaffleCantCome shares the fetch function, not the cache: it decides an irreversible action.

B61: PosterHomePlain takes {view, retry} and switches on every CardView kind.
- qr_error shows a failed box above everything else, also when a going night is shown, with Try again.
- Reuse the page's existing history-error markup (.load + .btn, 44px).
- Suggested words: 'We couldn't load your tickets just now. If you have one, its code is in your email too.' The current CARD_COPY.qrError states 'Your tickets are in your email', which is false for someone with none.
- The 'Buy one on the calendar' block renders only for kind 'none'.

ORDER: this job (readState + B61 + B67), then B62 (typed text lost), then B78 and B94 (can overwrite saved data), then lists, then the rest. B32, B41, B72 and B76 need a second small helper that separates 'server refused' from 'could not ask'; do not force them into readState.

### Tests
Not run: the checkout was read only. Red on unfixed code:
1. PosterHomePlain: qr_error with no going night -> no 'Buy one' text, alert shown, Try again calls retry once. The current mock's retry is a no-op; make it a spy.
2. PosterHomePlain: qr_error with a going night -> night and ticket failure both visible.
3. Table of every CardView kind against PosterHomePlain, PosterHome and HomeTicket: 'buy' copy only for 'none'; retry present for qr_error.
4. homeRaffleWin: first read ok, open door, Done, second read returns an error -> raffle-win-qr still shown. Repeat with a thrown read, and with a pick-again card.

Keep green / new safety cases:
5. First read fails -> existing failure box; Retry recovers.
6. Good read, then a successful reply with no locked win -> card disappears (given back or cancelled).
7. Person A has a card, switch to B, B's read fails -> A's QR never shown.
8. Unrecognised 200 reply -> failed, not 'no win'.
9. readStateOf table: data+error, data+paused, error, paused, disabled, loading, success with [] and null.

Follow-up guard: a check for `data = []` without isError and `if (error) return []/{}/null` in read functions, with a shrinking allowlist and a canary (R4 of check-script-conventions). METHOD allows a new guard only if an old one is removed, so prefer extending an existing check.

### What can go wrong (test each)
No save or database write changes in the first job. Risks:
- Leak: 'keep last good' in plain state would show the previous person's QR after an account swap. The user id in the key, plus useAuth's dropPersonalQueries, covers it. Do not add the key to PUBLIC_QUERY_ROOTS.
- Out-of-date ticket: a prize given back on another device can still show until the next good read. The door scan remains the authority. Never keep the card after a successful empty reply.
- Retry count: the app default of 1 would delay the failure box and break the mocked call order; hence retry false.
- Tests or shells without a QueryClientProvider will throw (raffleAfterWin). A comment in homeRaffleWin.tsx says it avoided React Query for this reason; update it.
- Ticket Retry blanks to 'loading' first (setLoaded(null)); fine, nothing good is lost.
- readState.ts may become an extra shared chunk: run the bundle and first-load request checks.
- prototype/photo-nudge/PosterHomePlain.tsx is a mockup copy; the screen-file guard may object. Keep the change a small addition.
- For later form screens (B62, B78, B94), a failed read must never seed a field or enable Save.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the dancer home is signed-in only; switching account never shows the other person's QR (test it)
- No signal: keep the last good ticket; with none, show the failed box with Try again
- Reload or Back: memory only: a reload reads again
- Second save: n/a because these two screens save nothing
- Account type: dancer accounts; no change for others
- Off or not loaded: loading, failed, ready; empty only after a successful reply

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
