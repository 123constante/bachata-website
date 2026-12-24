## Summary
- **Personal data goes when the signed-in person changes.** When a session expires, is signed out in another tab, or swaps to another account, every query that is not on a named public list is dropped, and the first person's stored email, name, city and "skip finish profile" are cleared. The sign-in token and anything a sign-in under way has stored are kept. Public pages keep their data.
- **User id added to query keys:** my-roles, my-role-intent, my-role-details, my-lineup-appearances, my-profile-progress, my-teach-requests, series-workspace, date-detail.
- **Settled answers are kept 5 minutes:** a finished profile, and the organiser page list on the account screens (still 60 s with no page or an open request).
- **Fewer reads on page load:** a published event asks nothing about edit rights, and the browser no longer repeats the city check the server has just made.

No screen looks or reads differently. No flag: undo is reverting this PR.

## Fix 1: the public list is complete, except the dancer page
Every query key in `src/` and `app/` was walked and each candidate's fetch read, with its database function or row-level security checked on prod.

**Decision needed: `dancer-profile` is NOT on the list, although the fix brief names it.** Its fetch reads `dancer_profiles` directly, and row-level security also gives a signed-in person their own or created rows after they are archived. The page filters on `is_active` only, and prod has 38 such rows with a login or a creator. Kept, one could show to the next person on the same device. So `/dancers/:id` still falls back to its skeleton when a session ends. To fix it: filter `archived_at` (and the person's visibility) in the three reads (`DancerProfile.tsx`, `app/routes/dancers.tsx`, `person-page/reads.ts`), then add `dancer-profile` and `person-snapshot`. Those files are outside this brief.

**Added (same answer for everyone):** dj-profile, teacher-profile, public-dancer-extras, hub-dancer-extras, restore-dancer-extras, people-badges, profile-program-appearances, public-ticket-types, search-results, more-events:organiser-flagship-v2, more-events:this-week-flagship, removed-extra-date, organiser-full-profile, organiser-public-contact, organiser-public-team, organiser-public-team-flags, organiser-picker-teacher-list, ambassador-link-public, ambassador-link-city, city-search, city-search-any, org-city-search, p3-ob-city, door-towns, dancer4-city-chips, dancer4-city-search, party-cities, party-week-cities, cancellation-reasons.

**Looks public, left off:**
- dancer-profile: a person can also read their own archived row.
- person-snapshot: built from dancer-profile.
- community-profiles: the function runs with the viewer's rights and has no visibility filter.
- more-events:other-organisers, org-organiser-pages: direct `organiser_profiles` reads with no live filter, so an owner can see their own draft.
- claimable-organisers: carries the viewer's own claim hints.
- event-guest-list: holds the name the viewer just added.
- organiser-venue-options: a signed-in read, with the public list as its fallback.
- p3-venue-rooms: an admin reads more rows.
- invite-preview, invite-join-preview: an invite sent to one person.
- dancer4-prefill-city: the key is the person's own city.
- setup-profile-name, own-organiser-entity, organiser-ownership, organiser-contact-settings: the person's own or owner-only data.

**Already on the list, not changed here:** `entity` can hold an owner's unpublished page, because `organiser/page/useOwnPage.tsx` copies the owner's row into that key, and `entities-organisers` has no live filter. One organiser row on prod is in that state today. Taking them off would blank public organiser pages, so this needs its own small fix.

## Left out: needs a decision
`check:dancer-area-isolation` (required) fails any PR that changes `src/modules/dancer-app/**` together with other app files, and the brief asks for both. The dancer-app half is written, tested and saved as `docs/handover/cache-rarely-changing-dancer-app.patch`, to go in its own PR after this one: the 5-minute dancer-area answer, `AllowedRedirect` and `NoProfileWayOut`, and the user id in profile-match-candidates and party-unread. Clearing on a person change already covers those keys.

## Choices to check
- Unsaved drafts stay when a session simply ends, so an expiry does not lose typing. They go when a different account is signed in.
- `app/root.tsx` is an extra file: the home route can hydrate after the city check has already run, so root passes the server's answer down.
- Test mocks and fixtures changed only because `myRolesQueryKey` and the other key helpers now take a user id. No assertion was loosened.
- Invalidations that used a bare root (for example `['my-roles']`) still do: that refreshes every id.

## Verified on real data
- Shapes surveyed: read-only counts on prod. 807 series: 80 live, 6 draft, 2 paused, 42 ended, 677 archived, across one-off, recurring, course and festival. 320 cities (2 active), every slug lower case. Fix 1: `dancer_profiles` 38 archived rows readable by a login or creator, 0 active rows hidden from the public; `organiser_profiles` 1 non-live row its owner can read; 25 public functions checked for use of the caller's identity. `event_permissions` and `signup_access_requests` are empty today.
- Checks run: new tests for the five brief cases, run against main first (13 of 22 failed there; the rest guard behaviour that must not change). Type check with 0 errors, build, knip, mojibake, integrity, isolation. Browser walk with live public reads. One review round, no findings. Fix 1: every root on the list tested against session expiry and an account swap through the real auth provider (59 failures on the old list, then all 194 tests in the file green). One more review round found claimable-organisers wrongly added; it was removed.
- NOT verified: the preview deployment (the sandbox cannot reach Vercel); a real signed-in account (the walk used a made-up session with writes blocked); a real token expiry. The browser smoke suite: 117 pass, 23 fail here and the same 23 fail on main; the P3 walk suite was not run. In this sandbox the unit tests that need the live database or a temp repo (17 in 5 files) fail the same way on main. The chunk-cycle, bundle-budget, lazy-css, images, rpc-typing, wallclock and architecture checks are also red here with the same findings as main, so CI is the judge of those. first-load-requests could not measure here.

## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways
- Walked: London home, a live festival page signed out and signed in, then a sign-out from another tab with that page open (title never left the screen, stored email gone), a draft link signed out ("Page not found", as before). Fix 1: a teacher, a DJ, an organiser and a search page, with the session ended and the network cut: the content stayed. The dancer page went to its skeleton (see the decision above). No city check and no permission read was sent.
- Not verified: a real phone, the organiser and account screens in a browser (covered by unit tests only)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBBAzZpMuHxVvAhNJa
