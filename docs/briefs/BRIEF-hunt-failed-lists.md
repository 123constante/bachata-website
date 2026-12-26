Branch: claude/hunt-failed-lists
Size: 14 files, 400 lines
Brief-version: 2

# Bug hunt B16 B17 B34 B64 B108: a failed load is not an empty list

## What main lacks
- extends: public lists tell a failed read apart from an empty one -- grep: isError in src/pages/Videographers.tsx

## Files
- `src/pages/DJs.tsx`
- `src/pages/Videographers.tsx`
- `src/pages/Organisers.tsx`
- `src/pages/FestivalHub.tsx`
- `src/components/DiscountPartners.tsx`
- `src/lib/seo/useEntitySlugOrId.ts`
- one shared failed-state component only if none exists yet, and the tests

## The bugs
### B16 DJs, Videographers, Organisers and Festivals show "nothing here" when the list failed to load
- Where: `src/pages/DJs.tsx:40` (directories-search) - CONFIRMED
- What the person sees: With no signal or a server fault the visitor is told there are no DJs, videographers or organisers, or sees an empty festival grid. There is no retry button.
- How it happens: Open /djs with the RPC failing. After React Query's retries the page shows "No DJs on the wall yet. Check back soon". /videographers shows "No Videographers Yet", /organisers shows "No organisers yet." and the festival hub shows a blank grid.
- Proof: Read in code. pages/DJs.tsx:40-50 throws on RPC error but reads only data = [] and isLoading, then DjsWall prints 'No DJs on the wall yet' (modules/person-page/wall/lists.tsx:32); cityHasNoRows also sees an empty list. Videographers.tsx:43 and :106, Organisers.tsx:271 with :603/:751 ('No organisers yet.') and FestivalHub.tsx:98 (data = [], no loading or error read) do the same. Routes are live in AnimatedRoutes. The /organisers SSR route swaps its server list for the client page after hydration (app/routes/list.organisers.tsx), so a failed client read replaces real rows with the empty state.
- Long-term fix: Same root cause as finding 4: 'data = []' with isError ignored. One shared list-state component (failed + Try again, distinct from empty), used by DJs.tsx, Videographers.tsx, Organisers.tsx, FestivalHub.tsx and checked on Dancers, Teachers, Venues, Vendors and all-profiles. City notes and count labels render only on success. No migration. Guard: one parametrised test over every directory route with a rejecting query, asserting retry is shown and the empty copy is not.

### B17 Organisers with upcoming nights are listed as quiet when a helper read fails, and the failure is cached
- Where: `src/pages/Organisers.tsx:283` (directories-search) - CONFIRMED
- What the person sees: Active organisers appear under "Quiet for now" with "No events yet", so dancers think they have stopped. It lasts for the 5 to 30 minute cache time of the read that failed.
- How it happens: The organiser list loads but get_organiser_next_event_dates fails once. The query returns {} as a success, so no organiser has a next date and all of them drop into the quiet group.
- Proof: Organisers.tsx: the queryFns for get_organiser_event_counts, next_event_dates and last_event_dates_v1 each 'return {}' on error, so failures are cached as success for 5, 15 and 30 minutes. Lines 358-385 then put every organiser with no next date and zero count into dormant, shown as 'Quiet for now' / 'No events yet' (desktop about 652-657, mobile 795-798). There is no isError handling, and while these queries load the same defaults apply. Production today returns 27 organisers with a next date, so a failed read visibly misstates them.
- Long-term fix: Root cause is that errors are swallowed into empty data. Throw in all three queryFns so React Query retries and does not cache the failure. Group into upcoming, recent and quiet only when the grouping queries have succeeded; otherwise show a flat A-Z list with no status text, or the standard error state. Guard: a test with a rejecting RPC asserting no 'No events yet' text, plus a lint or grep rule against 'if (error) return {}' or '[]' in queryFns (same class as finding 95).

### B108 Organisers page shows 'No organisers yet.' when the read fails
- Where: `https://www.bachatacalendar.co.uk/organisers:271` (live-walk) - CONFIRMED
- What the person sees: On a bad signal the visitor is told there are no organisers, with no retry.
- How it happens: Observed only because my walk first blocked one Supabase read (simulated failure): the page showed 'No organisers yet.' and logged 'Failed to fetch'. With the read allowed it lists organisers normally.
- Proof: fetchDirectoryOrganisers (lib/organiserDirectoryList.ts:31) throws on error; Organisers.tsx:271 reads only data = [] and isLoading, so after the retry isEmpty (:410) is true and it shows 'No organisers yet.' (:603, :751). organisersDirectory is true in the live bundle.
- Long-term fix: Root cause: '= []' default turns a failed read into an empty list. A shared directory state (loading, error with Retry, empty) used by Organisers and checked on the other directories; pages/Videographers.tsx has useQuery and no isError at all. Guard: each directory test with a rejected read asserts the empty copy is absent and Retry is present.

### B34 /discounts shows no organisers to a first-time visitor who has no saved city
- Where: `src/components/DiscountPartners.tsx:44` (tickets-checkout) - CONFIRMED
- What the person sees: A person opening the 'Active Organisers' page directly, from search or a shared link, sees a heading and nothing below it, although there are organisers to list.
- How it happens: On a phone with no activeCitySlug in storage, open /discounts. The path has no city, so citySlug is null and the query is disabled. isLoading is false for a disabled query, partners is undefined, and the component returns null. The organiser list never loads unless the visitor picks a city elsewhere first.
- Proof: components/DiscountPartners.tsx disables its query when !citySlug and returns null when there is no data. CityContext starts from the path, else localStorage, else null, and /discounts sets none, so a first-time visitor landing there sees the hero and spotlight but no partners. Read-only prod call: get_discount_partners_with_next_event returns 2 rows for null and 2 for london-gb, so there is content to show. Route is live (AnimatedRoutes.tsx:156).
- Long-term fix: Root cause: pages gate reads on the nullable stored city instead of resolving a page city. Use resolvePageCity(urlSlug ?? citySlug), as DJs.tsx already does, or drop the enabled gate since the RPC accepts null; correct the comment in the component that says London returns 0 rows. Grep the other 'enabled: !!citySlug' reads and move them to the same resolver. Add the shared failed/empty state (findings 4 and 16). Guard: render test with citySlug null expects partners.

### B64 A failed address lookup shows 'We could not find this dancer' and stays that way for minutes, with no useful retry
- Where: `src/lib/seo/useEntitySlugOrId.ts:80` (dancer-person) - CONFIRMED
- What the person sees: A real dancer, teacher, DJ or organiser page says the person does not exist after a brief network problem; the visitor leaves. A page already on screen can be replaced by this message.
- How it happens: The visitor reaches /dancers/<slug> by an in-app tap and the slug lookup fails, or returns to an open tab after 5 minutes and the focus refetch blips. The error is stored as a successful null for 5 minutes. id becomes undefined, the profile query is disabled, and the page shows 'missing' rather than 'failed'. The page's retry refetches only the profile, not the lookup.
- Proof: lib/seo/useEntitySlugOrId.ts returns null on a query error for dancer_profiles and venues, and calls the events and organiser resolvers with 'swallow'; the hook exposes no error. So a failed slug lookup is a successful 'no such thing', and on a refocus refetch after the 5 minute staleTime that null replaces good data. Server loaders throw and hydrate the cache (app/detailLoader.ts), which covers first load and most loader navigations, so the exposure is loader-less routes (venue, festival) and client refetches. Callers: DancerProfile:104, DJProfile:184, TeacherProfile:178, OrganiserProfile:462 (renders not found and noindex), VenueEntity:372, EventPage:55, FestivalDetail:1886. Read in code, not run.
- Long-term fix: Root cause: the 'swallow' mode turns transport errors into not-found. Make the client hook throw like the loader (one shared resolve function, drop the mode from resolvePublicOrganiserRef and resolvePublicEventRef) and return isError and refetch; React Query then keeps the previous good data on a failed refetch. Each of the seven callers shows the standard retry state on isError and reserves not-found/noindex for a successful null. Guard: hook test with a failing read expects isError and notFound false, and a failed refetch keeps the id.

## Rules
- Fix the cause once, reuse what the codebase has. One failed-load look everywhere: the app's existing standard error state with "Try again", distinct from empty and from loading. No new design.
- A failed refetch keeps the data already on screen.
- Each bug gets a test with a rejected read that fails on main. Run the new tests against the unfixed code first.
- File and line numbers below come from an audit: check them on the current main before changing.
- HTML entities in JSX, no raw Unicode punctuation. Large files go through scripts/safe-edit.py.
- Nothing spills sideways at 320 wide; tap targets use px sizes.
- PR body from the template, with "## Verified" and "## Not verified". Push once. Never merge, approve or deploy. Never run gh api.
- Do not change src/pages/Parties.tsx, src/pages/Festivals.tsx or src/pages/TeacherProfile.tsx (another job holds them).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- signed out: pages are public; same when signed out.
- no signal: the whole case: error with Try again, never "nothing here".
- reload or back: the read runs again.
- second save: n/a because nothing is saved.
- account type: n/a because these pages do not differ by account type.
- off or not loaded: that is this job.
