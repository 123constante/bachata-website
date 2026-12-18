# BRIEF: Early bird price tiers get a time of day (organiser ticket sheet)

Brief-version: 2
Design: https://claude.ai/artifact/968j9F5nVv6WHB1ekviRje (mockup v2, FROZEN; file docs/design/price-tier-time/mockup.html.md = the page source; exact CSS, sizes and text per state: docs/design/price-tier-time/spec-*.md). Build from the spec files, never from a description.
Size: 5 files, about 300 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/price-tier-time, one PR. Push and report. Never merge or approve.
Plan source: plans/FEATURE-price-tier-time.md (journeys, grid, 11 accepted silent decisions, done sentences). Owner 2026-12-18: NO switch, ships live (undo = revert the PR). No database change, no buyer-page change (stepLine already shows the time).

## What main lacks
- Time of day on early bird tiers -- grep: birdToInstant

## What to build
0. Write INVENTORY.md first (docs/handover/price-tier-time-inventory.md): every field, state and option of the tier cards from the admin app, the current Website editor and the public buyer page, each with file:line. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.

1. src/modules/organiser/p3/v2/EarlyBirds.tsx: Bird becomes { price, until, time } (time "HH:MM", default "23:59"). Add NEW helpers (do NOT edit the old untilToInstant/instantToUntil, WaysInGuide.tsx:122, useWaysInGuideSave.ts:48 and WaysInSummary.tsx:65 still use them for whole days): birdToInstant(until,time): time 23:59 -> the same instant untilToInstant gives (next-day 00:00 London); any other time -> that exact London minute (londonInputToIso(`${until}T${time}`)). instantToBird(iso): London 00:00 -> previous day 23:59; else date+time as stored. formOfStored/wantedOf use them; wantedOf sorts steps by INSTANT, not date string.
2. EarlyBirds UI per the spec files: card per tier ("Early bird N" + red Remove), £ price field, date and time side by side, "The whole of <day> counts." only at 23:59, "Running now" tag and locked fields for a started tier, price ladder "What buyers pay", saved-before hint, errors (missing date, time already passed, two tiers at the same moment) under the card, warning when price >= main price (existing birdsLookWrong). Typed values are never cleared on any error. New strings in src/modules/organiser/p3/v2/copy.ts only; HTML entities for punctuation.
3. src/modules/organiser/p3/v2/TicketSheetV2.tsx ~l.84-89: REMOVE the sameDay shortcut (a stored step on the same London day keeps its old instant): it would silently drop a time-only edit. Compare whole instants; an untouched saved tier must still send NO command (a stored 00:00 maps to 23:59 and back to the same instant). Map server refusals out_of_order, same_price, duplicate effective_from, rule 5 (not in the future) to plain copy lines.
4. Tests: new birds helper tests (23:59, 00:00, other time, March clock-change gap and October overlap, legacy 00:00 tier, two tiers same moment, sort by instant); writeTicket: time-only edit sends one step change, untouched sends nothing, started tier cannot move; update src/modules/organiser/p3/v2/__tests__/ticketSheet.test.tsx:239-241 that pin the old behaviour; Ways-in guide still opens a timed tier without changing it.

FAILURE LIST (tested): empty date; time empty (defaults 23:59); past moment; duplicate moment; price >= main (warning only); 4th tier blocked; free ticket drops tiers; count-based early bird hides date tiers; sold ticket shows only coming tiers; offline or save error keeps typed values; recurring series hint text.

Screen check from the first build job: 390x844 against the spec files, states No tiers / One / Three / Saved before / Mistakes / Already started. Handover docs/handover/price-tier-time.md with Verified / Not verified.

## Files
- src/modules/organiser/p3/v2/EarlyBirds.tsx
- src/modules/organiser/p3/v2/TicketSheetV2.tsx
- src/modules/organiser/p3/v2/copy.ts
- src/modules/organiser/p3/v2/__tests__/ticketSheet.test.tsx
- docs/handover/price-tier-time.md (new)
