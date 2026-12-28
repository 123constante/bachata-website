---
paths:
  - "src/**"
  - "app/**"
  - "scripts/**"
---

# Data and telemetry contracts

*Scoped rule: loads only when work touches the paths above. Moved verbatim from
the root CLAUDE.md on 2026-10-02; still mandatory.*

## Date venue/city contract (mandatory)

A date's own venue is `event_occurrence_override_p5.venue_id` (with `city_id`),
and it counts only when that key is in the row's `overridden_keys`. Otherwise
the date (`event_occurrence_p5`) uses its event's
`event_series_p5.default_venue_id` (with `default_city_id`).

Read paths must resolve the date's own venue first, then the event's: the shape
is `COALESCE(<date's own venue>, <event's default venue>)`. All shipped public
RPCs already do this. Any new public read path touching venue MUST use the same
pattern. (`calendar_occurrences` and `events` are retired and gone.)

A write that changes a venue asks first who holds a place
(`organiser_venue_change_check_v1`, through `useVenueChange`).

Health check: none. `check_occurrence_venue_contract_v1()` and its CI step were retired with the legacy mirror (admin `20261107020000`).

## Profile view telemetry

Use `emitProfileView(profileId, type)` from `lib/profileViewEmit.ts` on
any surface that renders a clickable profile. This is the mandate, not
`PersonChip` (which is one packaging of the same call for schedule densities).

## Event view tracking

`lib/analytics.ts` → `record_event_view_v1` RPC. Session-deduped per UTC day.
Bot-UA filtered, admin sessions skipped.

## Day-rollover logic

`src/lib/programDayRollover.ts` — sessions starting 00:00–08:00 of the day
after event start belong to the prior day. This logic must mirror
`admin/lib/programDayRollover.ts` exactly. A CI check (#8) validates the
fixture parity between repos.
