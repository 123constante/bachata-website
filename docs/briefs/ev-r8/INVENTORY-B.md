# INVENTORY-B: event page r8 B (flag organiserMatchEventPage), tab and night page x series state

Paths under `src/modules/organiser/p3/v2/`. "Pill" = EventShell.tsx:80. States: **live**, **allcx** (live, every coming night cancelled), **paused**, **ended**, **ended+tonight** (ended, a night today still to run).

| Surface | live | allcx | paused | ended / ended+tonight |
|---|---|---|---|---|
| Every pill | Live (EventShell.tsx:80) | Cancelled (was Live: GAP fixed, same `allNightsCancelled` as the night page) | Paused | Finished (Cancelled if all coming nights are cancelled) |
| Every Repeats row | Weekly on <day> (EveryBody.tsx:322) | same | same | Weekly on <day> (was "custom dates": GAP fixed, EveryBody.tsx:147-148) |
| Every status area | quiet End link (EveryBody.tsx:~355) | EndCard: Make it live again, shows error line (EveryBody.tsx:360-361) | EndCard: Make it live again + End + Cancel | EndCard: Make it live again only |
| Every Name sheet | shows a refused save in role=alert, keeps text (NameSheet.tsx:36) | same | same | server refuses owner series.upsert on ended: words shown (was silent) |
| Cancel all coming nights | partial stop says "Cancelled n of m nights..." (EveryBody.tsx:247) | n/a (nothing to cancel) | offered | not offered |
| Make it live again | partial stop says "Put back n of m nights..." (EveryBody.tsx:258) | yes | yes | not offered |
| "Pause, end or cancel" block | EndCard gutter fixed (eventShell.css, last rule) | same | same | same |
| Night page: Cancel <date> | shown (NightBody.tsx:243) | night shows Bring back | shown | hidden: server refuses (below) |
| Night page: why-line | none | "cancelled" line | none | `series_closed` words (programmeModel.ts:83) |

Server, occurrence.cancel on an ended series (read live, SELECT only, 2026-12-13, `apply_aggregate_write_p5`): comment "ADR-019 (20261109380000): an ended series is closed history. An owner's edit, date change or per-date write on one is admin-only", guarded by `NOT v_privileged AND v_series_lifecycle = 'ended'`. Same text mirrored at shared/eventState.ts:9-10. So tonight on an ended series is refused too: button hidden for all ended states (and Bring back, also occurrence.cancel).

Coverage: 9 rows x 5 states = 45 cells, 45 read from code, 0 GAPs left. Open: the exact refusal text for Name on an ended series is whatever `commandErrorMessage` gives (not walked in a browser).

Part-failure source: `runHeld` (editorModel.ts) now also returns `landed`; `useV2Save` keeps it (SaveBar.tsx `lastRun`); `saveNow` returns `landed`/`total` on a failure (saveNow.ts). The run stops at the first refused step, so `landed` nights are in; a retry skips them (held idempotency keys).
