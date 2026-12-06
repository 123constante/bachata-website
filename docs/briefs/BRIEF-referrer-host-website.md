# BRIEF: send referrer host with event views (Website, PR2 of 2)

Size: 5 files, 250 lines
Lane: careful (write path). Branch: claude/referrer-host-website. Owner "Pro" go-ahead 2026-12-06. Design: no screen change (data only); spec in the owner plan, decisions settled below.

## Goal
Event views also send WHERE the visitor came from (host only), behind a switch that is OFF by default. Pairs with admin PR1 (new RPC param `p_referrer_host text DEFAULT NULL`, column `event_views.referrer_host`). Deploy order: PR1 applied to prod FIRST; this PR may merge with the switch off before that, because with the switch off the RPC body is identical to today.

## Build
1. `src/lib/entryReferrer.ts`, modelled on `src/lib/refCode.ts` (read it; same sessionStorage + try/catch pattern, key `bc_entry_referrer`):
   - `captureEntryReferrer(referrer = document.referrer)`: call ONCE at app load. Parse with `new URL`; keep ONLY `hostname`, lower-cased, leading `www.` removed. No path, no query, never the full URL. Non-http(s) schemes: `android-app://com.google.android.googlequicksearchbox/...` -> keep the hostname part (`com.google.android.googlequicksearchbox`). Empty or unparsable -> store nothing.
   - FIRST referrer per tab wins: if a value is already held, do not overwrite (arrival source, not last page). Empty referrer on first load stores nothing, so a later in-app call cannot invent one.
   - Own domain (`bachatacalendar.co.uk` and `www.`, plus `*.vercel.app`) -> hold `internal`.
   - `referrerHostForTracking(): string | null` safe in SSR / blocked storage; never throws; max length 64 else null.
2. `src/main.tsx`: call `captureEntryReferrer()` on the line next to `captureRefCode(window.location.search)` (:15). Only when the flag below is on.
3. Switch: `src/lib/featureFlags.ts` add `referrerCapture: import.meta.env.VITE_ENABLE_REFERRER_CAPTURE === 'true'` (default OFF; unlike its neighbours which are on-unless-'false'). Add the name to `.env.example` if other flags are listed there.
4. `src/modules/event-page/useRecordEventView.ts`: when the flag is on and `referrerHostForTracking()` is non-null, add `p_referrer_host` to the RPC args (same spread pattern as `p_ref_code`). With flag off or null: args EXACTLY as today (test this by deep equality of the args object).
5. Regenerate BOTH types files for the new RPC arg once PR1 is applied: `src/integrations/supabase/types.ts` and `src/types/supabase.ts`. If PR1 is not yet applied to prod when you build, add the optional arg by hand to both `record_event_view_v1` Args (`p_referrer_host?: string`) matching how neighbours look, and say so under Not verified.
6. Festival page (`src/pages/FestivalDetail.tsx`) uses the same hook: no change needed; confirm in handover.

## Tests (vitest, new `src/lib/__tests__/entryReferrer.test.ts` plus a hook test)
google.com referrer -> `google.com`; `https://l.instagram.com/?u=x&e=a@b.com` -> `l.instagram.com` (no query, no email); `android-app://com.google.android.googlequicksearchbox/` -> that package host; empty -> null; garbage string -> null; own domain -> `internal`; second call does not overwrite the first; blocked sessionStorage (getItem/setItem throw) -> no throw, returns null; flag off -> RPC args deep-equal today's; flag on + referrer -> `p_referrer_host` present; 20+ calls cap nothing client side.

## Do not
Store or send the full URL, path or query. Change any other tracking writer (`eventLinkClicks.ts`, `profileViewEmit.ts`, `listImpressions.ts`). Touch any screen, copy or CSS. Turn the switch on anywhere. Add a cookie or new identifier.

## Definition of done
Unit tests green; `npm run lint`; `npm run pre-ship` as far as applicable; PR body "Verified on real data" block (shapes: what real `document.referrer` values look like are covered by the test list above; say honestly what was not walked). Handover: files, test names, Not verified.
