# Handover: hunt-failed-lists

- Branch `claude/hunt-failed-lists`, code complete at 40f91f4. tsc run on 40f91f4: 0 errors in branch files.
- **No PR is open.** `gh pr create` is refused in this cloud session, and the ticket forbids `gh api`, the only other route.
- Next: open a PR into `main` titled "fix: a failed load is not an empty list (B16 B17 B34 B64 B108)" with the body below (both PR body checks exit 0 on it), add the preview URL, then read CI.

---

## Summary
A failed read is no longer shown as an empty list or a missing page (B16, B17, B34, B64, B108).

- **Lists** (DJs, Videographers, Organisers, FestivalHub, DiscountPartners, and Dancers, which had the same bug): a failed read, or one waiting for signal, shows the existing `LoadFailedBox` with "Try again". No new component. Rows already on screen stay when a refetch fails.
- **B17**: the three helper reads on `/organisers` now throw instead of caching `{}`. Until both grouping reads are in, the list is plain A to Z with no status words.
- **B34**: `/discounts` uses `resolvePageCity`, so a first visit with no stored city lists London.
- **B64**: `useEntitySlugOrId` throws on a failed lookup and returns `isError` and `refetch`. Dancer, DJ, Organiser, Venue, Event and Festival pages show "did not load" with a retry that repeats the lookup. "Not found" and noindex are only for a lookup that succeeded and found nothing.

## Left out, on purpose
- `TeacherProfile.tsx` is held by another job. A failed address lookup there still reads "We could not find this teacher". It needs the same two lines as `DJProfile.tsx`.
- The `/festivals` route loader throws before the page renders, so with no signal that route can still show the app-level "Something went wrong" screen. The hub's own state covers client reads only.
- The `'swallow'` mode stays in the two resolvers because `app/lib/ogCardRender.ts` and `app/routes/event-night.tsx` still use it. Their doc comments still name the client hook as a swallow caller.
- An empty (not failed) `/discounts` still renders nothing, as its comment explains.
- `Vendors.tsx` already tells an error from empty, but has no "Try again".

## Verified on real data
- Shapes surveyed: read-only production counts: discount partners 2 for null, 2 for london-gb, 0 for bristol-gb; organiser event counts 51, next dates 27, last dates 30; active videographers 0
- Checks run: new `failedLoadIsNotEmpty.test.tsx`: 33 pass and 1 skip here, 32 of the same tests fail on main; tsc 0 errors; knip, dancer-area isolation, mojibake, integrity and build pass; full unit suite: 17 failures left, the same 17 on main with no network or keys (live-database contract tests and `integrityCouldNotRun`); it also caught a render loop this branch had added on /dancers, now fixed and its 5 related files rerun green
- NOT verified: signed-in pages, the live preview, and the bundle budget (`check-bundle-budget.mjs` cannot parse `vite.config.ts` here, on main either). Manifests compared by hand: one more request and about 1 KB gzip on list and person routes, `/event` unchanged. `npm run lint` and strict `check:images` are red here and on main

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: /djs, /videographers, /organisers, /discounts with the server failing then recovering, on a local dev server with mocked replies: "Try again" shown, 44px tall, no empty copy, no sideways spill, and the tap recovers. Also /organisers with one helper read failing, and /discounts on a first visit
- Not verified: a real phone; /festivals and the detail pages in a browser (component tests only); /dancers was walked for the failed state, not for the recovery

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEmHg1ReayH3Wf2jDn
