# Handover: flyer inbox W5 (new event, not sure, unread)

Branch `feat/flyer-inbox-w5`. Brief: `docs/briefs/flyer-inbox-w5.md` and rules `docs/plans/flyer-inbox-w5-worker.md`, both on `brief/flyer-inbox-w5`.
State: **PARTIAL**. Only item 5 (match.ts) is built. The session stopped at the owner's context gate.

## Done
- `match.ts`: names whose day, month or time words disagree ("Bachata Fridays" / "Bachata Saturdays") are never a sure match.
- `match.ts`: names that share only a kind-of-night word ("Moonlight Social" / "Sunday Social") are not alike, so the flyer reads as a new event. The same venue on the same day still asks.
- `__tests__/match.test.ts` (new, 18 cases). 6 of them fail on the old match.ts, by running it.

## Open (nothing of this exists yet)
Items 1 to 4 of the brief: `newEventPlan.ts`, `NewEventCard.tsx`, `AskCard.tsx`, organiser pick, monthly hand-over, `saveNew` in `applyCard.ts`, `canOpen`, the walk at 390 and 320, the live-page trace and the tap table.

## Needs an owner answer first
1. **A never-read flyer cannot be saved without losing "Try reading it again".** `flyer_inbox_apply_v1` needs status `ready`, so today's `sendReady` turns a `failed` card into `ready` first. The server then answers `not_read`. From then on the reader does nothing: `flyer-inbox-read` returns at once for any status but `reading` or `failed`, and `flyer_inbox_read_v1` refuses to write. `choose()` in CardPage makes the same change when an event is picked.
   Suggested: the database job that removes `not_read` should also let `apply` accept a `failed` card. The site then never changes the status of an unread card, keeps its pick on the phone, and shows the `not_read` words for `not_ready` too.
2. **`__tests__/changePlan.test.ts` is not in the brief's Files.** Its case `'a new event'` (about line 153) expects `'ask none', false`. Item 4 makes that row open, so the case must become the new stage and `true`. It was not touched. Allow that one line.
3. **"Guest" in the organiser step.** The brief says "Guest" is allowed. There is no organiser page with that word in its name, and the server refuses to go live with no organiser. Is it a page to be made, or the drawn Guest section (DJs and teachers on the flyer)?

## Facts read on production (read only, 2026-12-31)
- **Create plus live in one batch: by reading the functions, yes.** `event_command_batch_p5` passes each new version on to the next command of the same `target_id`, and any refusal undoes all of it. `_flyer_inbox_apply_open_v1` limits no command kinds. A one-off gets its date inside `series.upsert`; a weekly event gets its dates inside `series.set_recurrence`. The go-live check runs in `series.set_lifecycle` and again at commit. It was **not run**: the connector is read only.
- The first envelope must carry the client-made `target_id` and no `expected_version`.
- Idempotency keys are looked up by person and key only, and are stored only on success. A key must therefore differ for each card. Trap: if the series id is made from the card id with `addKey`, do not make the step keys with `addKey(card, series, step)`: the card id cancels out and every card gets the same keys. Use `addKey(card, <a fixed uuid>, step)`.
- Flag `organiser_new_rules` is on, so the server takes a session with no end. The brief still wants "end time". An end equal to the start is refused.
- Uploading a cover before the event exists is allowed for an admin (`organiser-flyers` insert rule).
- Reader kinds: one_off, weekly, monthly, course, festival, multi_event, not_enough, cancelled, moved. `description` is at most 500 letters. `sessions` rows are `{type, start, end, label}`, type class, party, social, workshop, doors or other.
- The one real card is weekly, with one event, one picture and two sessions without times.

## Design settled, not built
- `stageOf`: drop the early `unread` return; `read = null` becomes `ask unread`. New stage `new` for no match (not when cancelled, moved or paused) or when `draft.series === 'new'`. Monthly, course and festival get a stage of their own that calls `holdPasted` and opens `P3_PATHS.create`. Several dates stay `later`; that card needs a way back to the picker when "It is a new event" was tapped.
- `canOpen` is then `stage.s !== 'later'` for a card that is not being read.
- Typed values: one `fresh` object in `Draft`, where a missing key means the value read from the flyer. `choose()` must carry it over.
- Save: check offline and the day again, `fetchCard` (done means replay), resolve the city by name with `resolveCanonicalCity`, upload with `coverFor`, `savePlan(..., goLive: true)`, one batch, `p_programmes` empty.
- `VenueSheet` already holds search and "add a venue". `onPick(null)` is "Skip for now": treat it as close.
- One session is saved, start to end. Say so on the card, and name any DJ or teacher on the flyer that is not saved.

## Pull request: none yet
`gh pr create` is refused in a cloud session, and the only other way (`gh api`) is forbidden by the worker rules. The text is ready in `docs/handover/flyer-inbox-w5-pr-body.md` and passes both PR checks. No preview address was looked up.
Do not merge part 1 alone: a flyer that now reads "New event" cannot be opened until item 4 is built.

## Checks
- tsc run on e1d482c: 0 errors in branch files (`tsconfig.app.json`).
- The unit suite, eslint, knip, isolation and mojibake results are in the PR text. Run the unit suite as 6 shards, 2 at a time: in one go it takes over 7 minutes. It rewrites line endings in some `.snap` files; restore those.
- The `.githooks` files are not executable in a fresh clone, so git skips them without an error you would notice.
- The admin repo cannot be reached from this session, so the pending `not_read` job was not read.
