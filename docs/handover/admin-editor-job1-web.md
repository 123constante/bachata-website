# Admin editor job 1, website part: handover

Branch `feat/admin-editor-1`, ticket dt_28ee07865e51. Brief: `docs/briefs/admin-editor-job1-web.md` (version 2) on `brief/admin-editor-job1`.

## Done
- `shared/effectiveRole.ts`: an admin counts as owner. Used in SoldSheet, TicketsEntry, StripeStrip and OrgSheet.
- `p3/v2/AdminBar.tsx` + `adminBar.css`, mounted in EditorV2 for admins only.
- One status sheet (`EventStatus` with the `admin` prop). Every move sends its one real command.
- `TypeTools.tsx` holds only StopRepeatSheet (and its booked line); `onStop` is required.
- Night reads use the `admin` viewer for admins. The share link has no ref code for admins.
- Archived event: an admin gets a card with the old-editor link.
- Migration 20270328100022 is applied on prod (read-only check, 2026-12-28).

## Left
0. **The PR is not open.** `gh pr create` is refused in cloud sessions and the job forbids `gh api`. Open it from `feat/admin-editor-1` to `main` with the title and body below, and add the preview URL.
1. Reads that still send `organiser` and fail for an admin who does not run the event: `NightChanged.tsx` (undo of a date's change), `EveryBody.tsx` (cancel reason), `p3/data/dates.ts`, and `fetchDateDetailBatched` (used by TicketsV2). Pass the viewer role as `fetchDateDetail` does.
2. Bring it back does not restore the repeat rule. `series.resume_run` does; the brief asked for `set_lifecycle`. Owner decision.
3. The old-editor link opens the admin list; the event's own address there is not known in this repo.
4. Not walked in a browser: the ended event's sheet and the archived card.

## Checks
- Full unit suite on b487561: 45,830 passed, 18 failed. One was real (a dead `/admin` link) and is fixed; the 107 files around it pass on 6eaf291. The other 17 are not from this branch: 12 live-database contract tests (no network here) and 5 in `integrityCouldNotRun`, which fail the same on main here
- tsc run on 6eaf291: 0 errors in branch files.
- `lint:architecture` and strict `check:images` are red with the same counts on main.

## PR title
feat(admin-editor): admin bar, owner rights and working status moves in the organiser editor

## PR body

~~~markdown
## Summary
An admin opens any event in the organiser editor and acts as its owner. A dark ADMIN bar shows whose event it is, its status and "Back to admin". The status opens one sheet with every move.

| Move | Command sent, once |
|---|---|
| Put it live / Bring it back | `series.set_lifecycle` to live |
| Pause | `series.set_lifecycle` to paused |
| End | `series.end_run` (asks about tonight when there is a date today) |
| Stop repeating | `series.stop_repeating` with `keep_occurrence_ids` only |
| Take it off, keep past nights | `series.remove` (asks about tonight) |
| Take it off, hide everything | `series.set_lifecycle` to archived |

Brief: `docs/briefs/admin-editor-job1-web.md`, version 2. **The admin-repo PR (`feat/admin-editor-1` in bachata-admin) merges first.** No switch.

## Which layer refuses a draft that is not ready
Read on prod: `_cmd_series_set_lifecycle_p5` itself, through `_event_publish_blocking_reason_v1` (`publish_blocked: ...`). It has no admin exemption. The trigger `tg_enforce_lifecycle_transition` lets admins straight through, and admins skip the daily limit. The sheet shows the server's reason and stays open.

Migration 20270328100022 **is applied on prod** (read-only check, 2026-12-28), so Stop repeating is shown.

## Different from the brief or the drawing
- **The main night read also needed the admin viewer.** Prod refuses `organiser` from an admin who does not run the event (`viewer_role_mismatch`), so `fetchDateDetail` (`selfServeApi.ts`) takes the role too, not only NightBody line 115. The read now waits for the admin answer, for everyone.
- **"Open Stripe" is hidden for an admin who does not run the page.** Get paid lists only your own pages, so it would open the wrong account. The warning itself still shows.
- The archived card's "Open the old editor" opens the admin list: this repo holds no address for one event in the old editor.
- **Both admin links go to `https://admin.bachatacalendar.co.uk/admin`, not `/admin`.** This site has no `/admin` page, and the route guard test caught it.
- Admins stay on the event after a move instead of going to My events.
- Stop repeating leaves today's date out of the list (the server never removes it) and is hidden for courses (the server refuses).
- Below 420px the organiser name takes its own line in the bar.
- `onAllDates` in EventShell is taken from the drawing as asked; nothing passes it yet.
- 16 non-test files, over the brief's 14: `effectiveRole.ts` and `selfServeApi.ts` are the extra two.

## Known gaps
- **Bring it back does not restore the weekly repeat.** The brief asks for `set_lifecycle` to live; only `series.resume_run` restores the rule. The sheet says so.
- **Other reads still send `organiser`**, so they fail for an admin who does not run the event: undo of one date's change (NightChanged), the cancel reason on the Every tab (EveryBody), All dates (`data/dates.ts`) and the skip-door list (TicketsV2). Those files were outside this job.
- Pause until a date keeps its own no-signal words ("No signal. Your date is kept.").

## Tests changed
Seven existing test files gained a mock of `useIsAdmin` (not an admin) or admin rows, because the components now read it. No assertion was removed or loosened.

## Verified on real data
- Shapes surveyed: read-only counts on prod, 2026-12-28. Live: 30 weekly with a rule, 13 recurring without one, 2 courses, 6 festivals, 1 one-off. Paused: 1. Draft: 6. Ended: 70, none with a coming date. Archived: 693. Most coming dates on one event: 55; 1 live event has over 100 dates in all.
- Checks run: full unit suite on b487561: 45,830 passed, 18 failed. One was real (a dead `/admin` link) and is fixed; the 107 files around it pass on 6eaf291. The other 17 are not from this branch: 12 live-database contract tests (no network here) and 5 in `integrityCouldNotRun`, which fail the same on main here; tsc 0 errors in branch files; production build; knip, dancer-area isolation, mojibake, legacy tables and legacy RPC checks pass; eslint has the same 9 errors as main in these files. `lint:architecture` (51 violations) and strict `check:images` are red with the same counts on main.
- NOT verified: no command was sent to a real event, and no admin account was used on prod. The `integrity` job's other steps and e2e were not run locally. The preview was not opened.

## Phone QA
- Sizes checked: 390x844 and 320x640, nothing spills sideways and every new control is at least 44px tall.
- Walked: the real editor on fixture data as an admin: bar, status sheet, End, Pause, Stop repeating and Take it off on a live weekly event; the tonight question; the Every tab; a paused event; a one-off.
- Not verified: an ended event's sheet and the archived card in a browser (unit tests only), a real phone, a signed-in admin on the preview.

## Time
About 50 minutes. One review round: 5 findings, 3 fixed, 2 listed under Known gaps.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEuwKosnD7FrARF8Hk
~~~
