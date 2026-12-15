# BRIEF: Pause until a date, Website slice W1 (data + command + switch + error mapper; NO screen change)

Size: 5 files, 300 lines
Design: none (no visible change in this slice; the screens come in W2-W4 from the frozen mockup https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR)
Repo: 123constante/bachata-website (read origin/main, the local checkout is stale). New branch claude/pause-until-w1, one PR. Stop after the push and report. Never merge or approve.

Context: the DB feature is live (admin migrations 20270325230000, 20270326000000, 20270326010000). Series command `series.set_back_on` payload exactly {"back_on":"YYYY-MM-DD"|null}; `series.set_lifecycle` accepts an optional `back_on` when to=paused (same transaction). Refusals: `invalid_payload: back_on_not_after_today`, `invalid_payload: back_on_too_far: at most 365 days out`, `invalid_transition: series_not_paused`, `invalid_transition: pause_blocked_by_bookings <json [{date, occurrence_id}]>`, `retryable: booking_check_failed ...`. back_on must be tomorrow..today+365 (Europe/London). Slice 3a (admin) adds `back_on` to the admin_event_workspace_p5 read; it may land after you, so parse tolerantly (missing key = null).

Read first: INVENTORY rule: before coding write docs/handover/pause-until-w1-INVENTORY.md listing every touched field/function with file:line and end with a coverage count. Files: src/modules/organiser/shared/seriesCommands.ts (lifecycleCommand at ~214), src/modules/organiser/events/eventModel.ts (parseEventWorkspace, pausedOn at ~92), src/lib/featureFlags.ts, scripts/flag-expiry.json + scripts/check-flag-expiry.mjs.

BUILD:
1. featureFlags.ts: `pauseUntil: import.meta.env.VITE_ENABLE_PAUSE_UNTIL === 'true'` with the OFF=today comment; scripts/flag-expiry.json `expires` entry for it = release date + 14 days (use 2027-01-12 if release is not known; money/stored-data class).
2. seriesCommands.ts: `lifecycleCommand(to, opts?: {backOn?: string|null})` adds payload.back_on ONLY when to==='paused' and opts.backOn !== undefined; with no opts the output is byte-identical to today. New `setBackOnCommand(backOn: string|null)` -> {kind:'series.set_back_on', payload:{back_on}}.
3. eventModel.ts: parse `back_on` into `backOn: string|null` (slice(0,10)) next to pausedOn; missing/non-string = null.
4. New src/modules/organiser/p3/data/pauseError.ts: `mapPauseError(raw: string): {kind:'retry'|'blocked'|'date'|'notPaused'|'other'; nights?: {date:string; occurrenceId:string}[]}` parsing the prefixes above (retryable: -> retry; pause_blocked_by_bookings JSON -> blocked with nights, tolerate malformed JSON -> other; back_on_* -> date; series_not_paused -> notPaused). It NEVER returns raw DB text.
5. Tests for 2, 3, 4 (vitest, colocated). Existing tests stay green; with the switch off nothing user-visible changes.
Forbidden: any .tsx screen, the admin repo, other flags. Handover docs/handover/pause-until-w1.md with a Verified / Not verified block.
