# Brief: Weekend poster PR1: weekendPoster flag (off) and one-array Q&A with FAQPage JSON-LD
Brief-version: 2
Branch: claude/weekend-poster-pr1-flag-faq
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, about 100 lines

## Goal
First half of a restyle of the live page /bachata-this-weekend-london (src/pages/seo/BachataWeekend.tsx). This PR adds only the OFF switch and the shared Q&A data plus its test. No visible change: BachataWeekend.tsx is NOT edited here. PR2 (separate brief) builds the poster component that reads both.

## Background (checked by the orchestrator)
- Flag pattern: src/lib/featureFlags.ts, e.g. `learnMerged: import.meta.env.VITE_ENABLE_LEARN_MERGED === 'true'` with a 2-line comment above ("OFF = the page exactly as before. Turn on with VITE_ENABLE_..._ (Vercel env)"). Flags are build-time `VITE_` values, the same in the SSR and client builds.
- One-array Q&A pattern to copy: src/pages/seo/BachataInLondon.tsx lines 54-80 (`FAQS` array of {q, a}, one `FAQPage` JSON-LD built from the same array via `serialiseJsonLd` from '@/lib/serialiseJsonLd').
- Existing test file to extend (do not break its tests): src/pages/seo/__tests__/BachataWeekend.test.ts. Read it first and copy its import and style.

## What main lacks
- no weekendPoster flag exists in featureFlags.ts -- grep: weekendPoster
- no shared weekend Q&A array that feeds both visible text and JSON-LD -- grep: weekendFaq

## Files
- src/lib/featureFlags.ts
- src/pages/seo/__tests__/BachataWeekend.test.ts
- src/pages/seo/weekendFaq.ts (new)

## What to build
1. In src/lib/featureFlags.ts add, next to the other page flags and in the same style: `weekendPoster: import.meta.env.VITE_ENABLE_WEEKEND_POSTER === 'true',` with a 2-line comment: weekend page poster look; OFF = the page exactly as today; turn on with VITE_ENABLE_WEEKEND_POSTER=true (Vercel env). Check whether the file has a type or a list of flags that must also name it (grep another flag name such as peopleChips across src/ and scripts/ and mirror every place).
2. New src/pages/seo/weekendFaq.ts (use scripts/safe-write.py if the repo hook demands it). Exports:
   - `WEEKEND_FAQS: readonly { q: string; a: string }[]` with EXACTLY these 4 entries, wording verbatim, plain ASCII punctuation (no raw unicode dashes or quotes; use plain words):
     1. q "What days does this page cover?" a "This page covers the weekend. Use the day bar to jump between the days it lists."
     2. q "Are the times start times?" a "Each event shows the time listed for it, in 24-hour format. Tap an event for its details."
     3. q "Where do I find Monday to Thursday?" a "Use the links at the bottom of this page: Monday, Tuesday, Wednesday and Thursday each have their own link."
     4. q "Do I need a partner or experience?" a "This page lists classes, socials and parties. Tap an event for its details: the event page says who it is for."
   - `buildWeekendFaqJsonLd()` returning the schema.org FAQPage object (`@context`, `@type: 'FAQPage'`, `mainEntity` mapping each entry to Question/acceptedAnswer/Answer with `text` equal to `a`). Pure data, no React.
3. Extend src/pages/seo/__tests__/BachataWeekend.test.ts (add a new `describe`, keep existing tests untouched):
   - exactly 4 entries, no empty q or a, no duplicate q;
   - JSON-LD `mainEntity[i].name === WEEKEND_FAQS[i].q` and `acceptedAnswer.text === WEEKEND_FAQS[i].a` for all i (so the JSON-LD can never differ from the visible text);
   - no digit and no word "first" or "usually" in any answer (no claims that can go stale);
   - `featureFlags.weekendPoster` is `false` when the env var is unset (import the flags object the way another flag test in the repo does; grep tests for `featureFlags` to copy it).
4. Run the new and existing tests for this file. Do NOT run vitest on this PC: use `node "$HOME/.claude/bin/dell-run.mjs" website <sha> -- npx vitest run src/pages/seo/__tests__/BachataWeekend.test.ts` (push first so the sha exists). Also run `npx tsc --noEmit` the same way if it fits, and `npm run lint` pieces that apply to the 3 files.

## Rules for this job
- Read this brief with `git fetch origin brief/weekend-poster-pr1-flag-faq` then `git show FETCH_HEAD:docs/briefs/weekend-poster-pr1-flag-faq.md`. Never call `gh api`.
- Push the branch early (first commit as soon as the flag exists), then push again as you go.
- Do not edit BachataWeekend.tsx, app/routes/*, or any component. Do not import the new file anywhere yet (PR2 does).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: none, no data read / - Checks run: / - NOT verified:); no "## Phone QA" section (no screen change, flag unused); tests green on the Dell; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
