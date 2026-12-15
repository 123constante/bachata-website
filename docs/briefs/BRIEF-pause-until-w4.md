# BRIEF: Pause until a date, Website slice W4 (public paused banner says "Back on <day>")

Brief-version: 2
Size: 4 files, 250 lines
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (FROZEN mockup v3, screen E "public"). Spec: docs/briefs/pause-until-app/spec/public.json (the banner element and the two notes under it). Ignore the `nav` tab bar and the state buttons in the spec (tool chrome). Build from the spec numbers and text. Behaviour: docs/briefs/pause-until-app/FEATURE.md.
Repo: 123constante/bachata-website. Base: origin/main (W1-W3 merged). New branch claude/pause-until-w4, one PR. Stop after the push and report. Never merge or approve.

FIRST write docs/handover/pause-until-w4-INVENTORY.md: every field/state/option of the current public paused page (EventPausedBanner.tsx, BentoPage.tsx ~line 808 lifecycleBanners, lifecycleBanner.ts, buildEventPageModel.ts isPaused, the SEO policy and JSON-LD paused rules, eventPageContract.test.ts) and mockup screen E, file:line, GAPs, ending with a coverage count.

BUILD behind flags.pauseUntil (OFF = unchanged, byte-for-byte same banner): the public snapshot already carries event.back_on ('YYYY-MM-DD' | null, from get_event_page_snapshot_v2 via _event_view_snapshot_compat_v1). Thread it through the snapshot types and model (eventRpcs.ts, eventPageContract field list) to EventPausedBanner. Flag ON + paused + back_on set and in the future: banner shows "Back on <Wed 20 Jan>." per spec (London date, no year when within this year). back_on null, missing or in the past: keep today's words "Check back later or follow the organiser for updates." Past-dates line and the PAUSED badge as in the spec. Banner stays one sticky wrapper (BentoPage), stacking rules unchanged. Do NOT change SEO/JSON-LD behaviour: a paused series still carries no Event node; the date is visible text only.
Tests for each state (flag off, on with date, null, past, bad string), plus the contract test update. Handover docs/handover/pause-until-w4.md with Verified / Not verified. PR body per ticket text.

## Files
- src/modules/event-page/bento/EventPausedBanner.tsx
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/buildEventPageModel.ts
- src/integrations/supabase/eventRpcs.ts

## What main lacks
- extends: Public EventPausedBanner shows only the fixed "On hiatus" words; back_on reaches the public snapshot but nothing renders it. -- src/modules/event-page/bento/EventPausedBanner.tsx
