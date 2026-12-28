# Venue lookup: our own places data, the loader, and the answer's shape

Design: `docs/design/venue-lookup/DESIGN.md` on branch `brief/venue-lookup-data`. The website and admin screens build from the
"Answer" section below. Code: `supabase/functions/_shared/venueLookup.ts`, migration `20270328100504_venue_ref_data.sql`,
`scripts/load-venue-ref-data.mjs`, `.github/workflows/venue-ref-data.yml`.

## The data

| Table | What | Source and licence |
|---|---|---|
| `ref_places` | venue-like places in the London box (about 177,600) | Overture Maps Foundation places. CDLA-Permissive-2.0; Foursquare records Apache-2.0; AllThePlaces CC0 |
| `ref_stations` | tube, DLR, Overground, Elizabeth line, tram and rail stations, Great Britain | Transport for London, OGL-based |
| `ref_osm` | public car parks and wheelchair tags, London | OpenStreetMap, ODbL. Kept in its own table: never copy it into another one |
| `ref_batches` | one row per load; exactly one is live | ours |
| `venue_lookup_log` | one row per lookup: who, mode, outcome, ms, sources. No search text. Kept 90 days | ours |

Nobody has a table grant. Only the service role can call `venue_ref_*` (loader) and `venue_lookup_*` (edge function).
Size with today's release: `ref_places` is 77 MB with its indexes (37 + 41; measured in Postgres 16); prod is 295 MB. During
a load two batches sit side by side, so plan for about 155 MB; the freed space is reused by the next load.

### Credit and NOTICE
Show this wherever lookup results are shown:

> Places: Overture Maps Foundation. Stations: Powered by TfL Open Data. Car parks and access: © OpenStreetMap contributors
> (openstreetmap.org/copyright), ODbL. Postcodes: contains OS data, Royal Mail data and National Statistics data
> © Crown copyright and database right.

NOTICE (Apache-2.0 part of Overture places): Copyright Foursquare Labs, Inc. All rights reserved. Licensed under the Apache
License, Version 2.0. The data was filtered to London and to venue-like categories, and reshaped, by us.

## Loading

The workflow **Venue reference data** loads on the 25th of each month and checks the age every day.
1. Download all three sources (no secret in this step). Too few rows, or one source down = stop.
2. Send them as a new batch, beside the live one.
3. Name gate: at least 43 of 72 (59.7%) of our London venues must have the right place (within 150 m) in the top 5 by name alone.
4. Swap in one step, refused when any count moved more than 20%. Then the old rows are deleted.

The same Overture release again changes nothing. A failure at any step leaves the live data as it was. Empty or older than
45 days, or a failed run: one GitHub issue "Venue data: old, empty or not loading" mentions the owner, who gets GitHub's email.

**Owner side:** secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the GitHub environment **`trusted`** (Settings,
Environments, trusted). Other workflows already read these names from there. Do not add a repository-level secret.
Before the workflow may read them, `venue-ref-data.yml` must be added by the owner side to `readers_allowed` of both names in
`.github/automation/secrets-register.json`.
**First load:** apply the migration, deploy `venue-lookup`, then run the workflow by hand with task = `load`.
**A real change over 20%:** check why first. If it is right, set the live batch's `counts` by hand (approved write), then load again.
**Order matters:** migration before function. Undo: previous function first, then `docs/undo/20270328100504_venue_ref_data.sql`.

## Asking

`POST venue-lookup` with a signed-in user's token. 60 calls an hour for one person (and 30 a minute): `{ok:false, reason:"slow_down"}`.
Everything answers inside 8 s.

| `mode` | Send | For |
|---|---|---|
| `find` | `q`: a name, a postcode, a Google Maps link or pasted share text (2000 letters) | the one find box; new screens use this |
| `search` / `postcode` / `link` | `q` / `postcode` / `url` | the same three, already sorted (today's screens) |
| `details` | `lat`, `lng`, and if known `name`, `postcode`, `osm` | after the pin was moved or typed |

## Answer

Fields that existed before keep their name and meaning: `ok`, `reason`, `results`, `place`, `details.{station, parking, venue,
postcodes, postcodeDistanceM, postcodeMismatch, degraded}`. New ones stand beside them:

```jsonc
{
  "ok": true,
  "candidates": [{                    // 5 at most, our venues first. NEVER pick one without a tap
    "kind": "ours",                   // "ours" | "place"
    "venue_id": "uuid", "place_ref": null,   // one of the two is set
    "match": "strong",                // "strong": ask "Is this it?"; "maybe": ask "Which one?"
    "photo_url": "https://...", "draft": false, "closed": false,
    "facts": {
      "name":       { "value": "Tango Hall", "source": "ours", "state": "found" },
      "street":     {}, "postcode": {}, "city": {}, "website": {}, "phone": {},   // the same three keys, text values
      "pin":        { "value": { "lat": 51.5, "lng": -0.1 }, "source": "ours", "state": "found" },
      "station":    { "value": { "name": "Bank", "modes": ["tube", "dlr"], "lines": ["Central"], "distanceM": 334, "walkMinutes": 5 }, "source": "tfl", "state": "found" },
      "parking":    { "value": { "name": "NCP", "distanceM": 222, "fee": "yes" }, "source": "osm", "state": "found" },
      "wheelchair": { "value": "limited", "source": "osm", "state": "check" }
    }
  }],
  "candidates_state": "found",        // "found" | "not_found" | "could_not_check"
  "data": { "state": "ok", "release": "2026-12-16.0", "loaded_at": "..." },   // "ok" | "stale" | "not_loaded"; null = not reached
  "from_link": {}                     // link only: the same facts, read from the link and its text
}
```

- **state**: `found` = show it; `check` = show it and ask the person to check; `not_found` = we looked, "add it";
  `could_not_check` = nobody was able to look: say "Could not check" and offer Try again. Never show that as "not found".
- **source**: `ours`, `overture`, `tfl`, `osm`, `link`, `postcodes.io`, or null when there is no value.
- For `kind: "ours"`, `parking.value` is `{available, notes}`, `wheelchair.value` is the saved text, `station.distanceM` is null.
- A website or phone from the dataset is always `check`: a few belong to someone else at the address.
- Walk minutes are an estimate (straight line x 1.3 at 80 m a minute): say "about". Station within 1200 m, car park within 500 m.
- Parking and wheelchair outside London are `could_not_check`: we hold no data there. The same for stations outside Great Britain.
- `from_link.pin` is `found` when the link holds the place's own pin, `check` when it is only the map's centre or a postcode's.
- `details.facts` has `station`, `parking`, `wheelchair`. `details.postcode_options` is `{value: [up to 10 nearest], source, state}`:
  offer them, never fill one in silently.
- `ok:false` with `lookup_unavailable`: could not check. `postcode_not_found`: checked, no such postcode. `no_pin_in_link` may
  carry `candidates` when the name alone gave some.
- Outside London there are no `place` candidates: "Search wider" (the phone's own search) or typing it in.
