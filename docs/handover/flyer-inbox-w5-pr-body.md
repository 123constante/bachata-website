## Summary
- An admin can put a brand new event live from a flyer, for one date or every week: name, date, times, venue, description, organiser and guests. One all-or-nothing save makes the event, adds the picture and programme, puts it live and closes the flyer.
- "Which event is this flyer for?" now offers "It is a new event". A flyer that could not be read can be put on an event or made into a new one, with empty boxes.
- A "New event" row opens. Monthly, course and festival flyers open today's create screens with the picture.
- Names whose day or time words disagree are never a sure match, and "Moonlight Social" with nothing like it on the calendar reads as new.

**Needs the database job that lets a never-read or failed flyer be saved.** It is not on production yet (read 2026-12-31). Until then an unread flyer answers "This flyer could not be read, so it cannot be saved yet. Try reading it again." and keeps everything typed. Flyers that were read do not need it.

### Choices to check
- Organiser and guest have their own screen, opened by Go live when one of them still needs an answer. When neither does, Go live on the card saves at once, with "Organiser: <name>. Change" above it.
- One session is saved, start to end. When the flyer names several, the card says so.
- After Go live the card stays, with "See the event" and "Next flyer", because the saved line in the list cannot hold a link.
- No price is read, shown or saved. Payment is "at the door", as the brief says.

### From the save to the live pages (read in the live functions, not run)
| Fact | Saved as | Event page | Calendar |
| --- | --- | --- | --- |
| Name | `series.upsert` name | snapshot from `event_view_p5` | `get_calendar_events_v2`: series name, unless the date has its own title |
| Date | `default_start_date`, or the weekly rule | the event's dates | `event_occurrence_p5.occurrence_date` |
| Times | one programme session | the session, and the date's hours | session times, and the date's start and end |
| Venue, city | `default_venue_id`, `default_city_id` | snapshot | joins on `venues` and `cities` |
| Organiser | the organiser list, one page | snapshot | first organiser in the list |
| Picture | `default_cover_image_url` | snapshot | `_occurrence_flyer_v1` |
| Description | `default_description` | snapshot | not shown |
| Live | `series.set_lifecycle` | `resolve_public_event_ref_v1` finds a live event by its id | live events only |

For the event page I read the entry function and the id lookup, not every line of the snapshot builder.

## Fix round: three screen gaps (brief `flyer-inbox-w5-fix1`)
- Organiser and guest moved to a second screen (the drawing's `who` case). Opening it saves nothing.
- The New event card shows the event date under the name. With an empty date box it shows "Shared <day>".
- A refused save on either screen is said inside the bottom bar.
- Checked: 625 flyer-inbox tests (10 fail on the code before this round); unit suite 49402 pass, 17 fail in the same 5 untouched files as before; `tsconfig.app.json` typecheck 0 errors; build passes; knip, dancer-area isolation, mojibake pass. `npm run lint` has 8 red links, each also red on `main`.
- Walked at 390x844 and 320x844 with a fake server: card, organiser screen, refused save on both, Inbox and reopen. No sideways spill. A real save was not made.
- Build rules: 1 "two taps" and "no organiser on the flyer"; 2 n/a; 3 "the organisers do not load", "a refused save"; 4 date header case; 5 `why` callers unchanged, `cardWhy` is new; 6 Inbox and reopen cases; 7 n/a.

## Verified on real data
- Shapes surveyed: 1 inbox card on production (weekly, read, both times, no organiser named, sessions class and social); 56 organiser pages, 53 of them live, no two live pages with the same name; 81 venues. Earlier for match.ts: 55 live and paused event names, 3192 comparisons, 30 changed.
- Checks run: 621 flyer-inbox tests; the live text of the batch, programme and apply functions; the table below.
- NOT verified: no save was made on production (read-only access), so create plus go live in one batch is proven by reading only. The real card was not opened in the new screens.

## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways
- Walked: inbox, new event (Change venue, venue sheet, guest pick, Go live, live card), no organiser, all organisers, could not read, blank new event, not sure, search, monthly to the create screens. Fake server, made-up data
- Not verified: a real phone, a real sign-in, adding a new venue in the browser, a production build preview

| CI job / check | Result |
| --- | --- |
| Unit tests, 6 shards | 49462 pass, 17 fail in 5 files this change does not touch: 12 need a real Supabase key, 5 in `integrityCouldNotRun.test.ts` (the same 17 as the first part of this branch). Run just before the city check and a test-only lint fix; not run on main |
| flyer-inbox tests (on the last code) | 621 pass |
| Typecheck (`tsconfig.app.json`) | 0 errors in branch files |
| eslint on the folder | 0 errors, 3 warnings in `parts.tsx`, not changed here |
| knip, dancer-area isolation, mojibake, `check-integrity.sh`, image widths, legacy tables, legacy RPCs, P3 specs, entry points, going RPCs | pass |
| `lint:architecture`, `check:images` (strict), `check:onboarding-write-doors`, `check:rpc-typing`, `check:wallclock-brand` | red, with the same findings on main |
| `check:p3-refusal-reasons` | cannot run here, same on main |
| Build, chunk cycles | pass |
| `check:bundle-budget`, `check:doc-weight` | red here and on main (the budget guard cannot read `vite.config.ts`), so bundle size was not measured |
| `check:lazy-route-css` | red here and on main, 44 findings each. One differs: a shared style file is named `V2Sheet` here and `ClassInvites` on main |
| `check:first-load-requests` | cannot measure here (no `index.html` in the build) |
| e2e smoke, lighthouse, contract checks against the database | not run |

### Tests changed
- `changePlan.test.ts`: "a new event" now opens (allowed in the brief). A second case, "a pick made for one event on the flyer is not used for another", expected `ask` for a flyer with no match; that is now `new` for the same reason.
- `applyCard.test.ts`: one case said the picker never offers "new event". It now must.

### Build rules
1. Busy lock `once()`, card version, same event id and keys for each card: "two taps", "the answer is lost", "saved or changed on another phone". Boxes are locked while saving.
2. n/a (nothing merged, erased or moved).
3. "the organisers do not load", "no signal", names lookup failed.
4. `newEventPlan.test.ts`: empty, past, today, after midnight, clock change, over 100 organisers.
5. Every caller of `sendReady` now sends straight from the card; a failed card keeps its status.
6. "everything typed stays" after refusal, no signal, reload, and picking another event and back.
7. n/a.

| Button | Destination | Prototype / OLD |
| --- | --- | --- |
| New event row | new event card | prototype |
| Not new? Pick the event it belongs to | search | prototype |
| Change, venue rows, Search all venues, Add a new venue | venue list, venue sheet | prototype |
| Organiser rows, Search all organisers | picked, full list | prototype |
| Guest rows, Add a new person | picked, name box | prototype |
| Go live | live card | prototype |
| See the event, Next flyer | public event page, next card | asked for in the brief |
| It is a new event | new event card | prototype |
| Try reading it again | reads again | prototype |
| Open and check it | create screens | prototype (its destination is today's create screens) |

- [x] New event
- [x] Organiser pick
- [x] Not sure which event
- [x] Could not read

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDnTLunR6qGzbvChws
