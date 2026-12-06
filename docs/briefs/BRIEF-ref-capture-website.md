# BRIEF: organiser ?ref= code works in the live app (Website, S1 of 3)

Size: 5 files, 200 lines
Lane: careful (write path, redirects). Branch: claude/ref-capture-website. Owner "Pro: staged" go-ahead 2026-12-06. No screen change. Spec: the owner plan FEATURE-organiser-ref-link (S1 only; S2 share links and S3 numbers line are NOT in this PR).

## Goal
A visitor who lands on `/event/<ref>?ref=<code>` has the code held for the session so the view and ticket-tap writers send `p_ref_code`. Today it never works: `captureRefCode` is only called in `src/main.tsx`, which is DEAD in production (live entry is `app/entry.client.tsx`). Prod has 0 tagged rows in 8 weeks. Switch OFF by default.

## Build
1. `app/entry.client.tsx`: inside `if (typeof window !== "undefined")`, next to the existing `if (flags.referrerCapture) captureEntryReferrer();` line (added by #2889, read it), add `if (flags.refCapture) captureRefCode(window.location.search);` and the import from `@/lib/refCode`. Comment: src/main.tsx also calls this but is dead in production.
2. `src/lib/featureFlags.ts`: add `refCapture: import.meta.env.VITE_ENABLE_REF_CAPTURE === 'true'` (default OFF, same pattern as `referrerCapture`). Add to `.env.example` if flags are listed there.
3. Redirects drop the code (verified live 2026-12-06: `https://www.bachatacalendar.co.uk/event/musketeers?ref=abcdef12` answers 301 to `https://musketeers.bachatacalendar.co.uk/` with no query; sessionStorage is per origin, so the tag would be lost). Fix in `app/routes/event.tsx` (the D2a block near line 185-192, builds `qs` from `occurrenceId` only) and `app/routes/organiser.tsx` (near line 74, redirect to `organiserSubdomainOrigin(...)/`): keep a valid code on the redirect target. Valid = lower-cased `ref` matching `^[a-z0-9]{6,12}$` (reuse the exact check in `src/lib/refCode.ts`; export a small pure helper from there rather than a second regex). Build the query with URLSearchParams so `occurrenceId` and `ref` can both be present. Only when the flag-independent redirect already fires; do NOT gate this on `refCapture` (a redirect that keeps a valid ref is harmless with the flag off). No other query keys are carried. Check the other redirects in those two files (UUID to slug 301, `redirectToCanonicalSlug`) keep the query; add a test for any that do not.
4. Do not touch `useRecordEventView.ts`, `eventLinkClicks.ts`, the share buttons, or any dashboard screen.

## Tests (vitest)
- Source-text test like `app/entryClientReferrer.test.ts`: entry.client contains the `flags.refCapture` line and both imports.
- Redirect helper: valid code kept (and lower-cased); malformed (too short, too long, symbols, empty) dropped; `occurrenceId` + `ref` both kept; nothing else carried; no query when neither present (today's URL exactly).
- Loader tests for event and organiser redirects if the existing loader tests allow it (follow the style of the nearest existing test); otherwise unit-test the URL builder and say so under Not verified.
- Flag off: `captureRefCode` is not called.

## Do not
Turn any switch on. Store or log the code anywhere new. Change cache headers. Edit `src/main.tsx` (dead).

## Definition of done
Unit tests green; `npm run lint`; `npm run pre-ship` as far as applicable; PR body "Verified on real data" block with honest "Not verified" (no real phone walk yet: the walk is done by the orchestrator on the Dell after merge). Handover: files, test names, Not verified.
