# HANDOVER ev-shell W4 (fixture page for the 18 event-status frames)

Branch `claude/ev-shell-w4`. Route `/account/p3/fixture/event?case=<case>` (flags organiserMatchFixtures + organiserEditorV2; organiserMatchEventPage for the new look).

## Done
- `r4/__fixtures__/eventFixture.tsx`: 18 cases, own MemoryRouter, seeded cache, real `R4Shell`, real `R4EditorGate` (the `/events/:id` render) and real My events. Clock pinned to Fri 11 Dec 2026 noon (Thu 10 Dec for the sheet cases whose frame has no "Did tonight happen?"). While mounted `supabase.rpc` answers locally: commands succeed, ev-remove-sold's remove is refused with `series_has_sales`, reads stay pending. No real command is sent.
- `shell/P3Routes.tsx`: lazy route behind organiserMatchFixtures.
- `r4/R4Shell.tsx`: flag organiserMatchEventPage, single event page has no exit bar and no tabs.
- `r4/MatchStates.tsx`: "Start it again" no longer `disabled` while saving (aria-busy; the send guard still blocks a second tap). `r4/R4EventsMatch.tsx`: `Top` is now a function `top(g)`, not a component defined in render (the file brief item 4 meant).
- `r4/__fixtures__/__tests__/eventFixture.test.tsx`: all 18 cases render; exit bar / tabs on and off.

## Coverage (frames drawn from the fixture / 18)
Checked by text in a throwaway test: ev-every, ev-end-tonight (sheet by tap), ev-cancelall (12 tickets sold, See buyers), ev-remove-sold (matches frame), ev-paused, ev-ended, ev-removed, ev-one-night (page draws; line-up and 5 going not seeded).
Same data and same route, sheet by tap, not individually text-checked: ev-end, ev-pause-ask, ev-remove-ask, ev-one-end.
GAPs / not matching the frame:
- ev-night (weekly night tab): page body renders empty with the seed; needs the night's programme seeded (not done). Line-ups (Ana, Marco ...), "5 going", Guests 4, raffle 12 are not seeded anywhere.
- ev-restarted / ev-liveagain: reached by tapping "Start it again" (stubbed success); not walked.
- ev-lastnight: My events draws no "Last night: Fri 18 Dec / Keep it going" today; needs more files. ev-one-paused / ev-one-ended: seeded as paused / ended one-off; frame text was not read.
- ev-end-tonight lists "Fri 18 Dec, Fri 25 Dec" not "Fri 11 Dec, Fri 18 Dec" for last night.
- ev-remove-ask copy says "It moves to Finished in your events..." not the frame's "It leaves your events and the calendar..." (sheet code, outside this brief).

## Not verified
No 390x844 browser walk; no prod shape survey (fixture only); not all CI jobs run locally; no PR opened (gh pr refused in this environment).
