# Brief: SEO W1a: pure event title and description builder with table tests
Brief-version: 2
Branch: claude/seo-w1a-title-builder
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, 300 lines

## Goal
Add two pure functions and their table tests. Nothing is wired in: no route, loader or head file changes (that is the next slice, W1b). Owner decision 2026-12-10: Google title style `{Name} | {Area}, {City} | Bachata Calendar`.

## What main lacks
- One pure builder makes the event Google title (Name | Area, City | Bachata Calendar) -- grep: buildEventSeoTitle
- One pure cleaner makes the Google description (no emoji, markdown, links; cut near 155) -- grep: cleanSeoDescription

## Files
- app/lib/eventSeoText.ts (new) about 130 lines
- app/lib/eventSeoText.test.ts (new) about 170 lines

## What to build
Export from `app/lib/eventSeoText.ts` (no imports from React, Supabase or the DOM; plain strings in, strings out):

1. `buildEventSeoTitle({ name, type, area, city, country, countryCode })` returns a string. `type` is `'festival'` or anything else.
   - `name`: collapse runs of whitespace to one space, trim. Capitals as typed. Never cut.
   - Non-festival place: `bits = [area kept ? area : null, city kept ? city : null]` joined with `, `.
     - A place is "held" by the name when the whole place appears in the name as a whole word, any letter case. Whole word = the characters before and after it are not letters or digits (Unicode `\p{L}\p{N}`, escape regex characters in the place). "Oval" must NOT match inside "Removal".
     - Area kept only if present and not held by the name.
     - City kept only if present and (area kept OR city not held by the name). Rule: the city stays whenever the area stays.
   - Festival place: `[city, country only when countryCode is set and is not 'GB']`, each dropped when held by the name, joined with `, `. No country saved but a city = city only. Festivals never use `area`.
   - Title = `[name, place, 'Bachata Calendar']` filtered for empty and joined with ` | `. If that is longer than 60 characters, drop the brand (`[name, place]` joined). Never produce `| |`, "undefined" or "null".
   - Empty name returns an empty string (the caller then keeps today's title).
2. `cleanSeoDescription(raw: string | null | undefined)` returns a string for Google's description tag:
   - Remove links (`https?://...` and `www....`), markdown marks (`*`, backticks, `~`, `__`, leading `#`, leading list dashes, bullets, `>`), emoji (`\p{Extended_Pictographic}`), flags (regional indicators U+1F1E6 to U+1F1FF), skin-tone modifiers (U+1F3FB to U+1F3FF), zero-width joiners and variation selectors (U+200D, U+FE0F, U+20E3). Normalise bold or fancy maths letters with NFKC FIRST so "𝗕𝗮𝗰𝗵𝗮𝘁𝗮" becomes "Bachata".
   - Collapse all whitespace and line breaks to single spaces, trim, remove a space before `, . ! ? : ;`.
   - Keep accents, pound signs and curly quotes (17 of 37 live texts use curly quotes). Keep `&mdash;` style punctuation only if it is in the source.
   - If the result is 155 characters or fewer return it. Otherwise cut to 153 characters, back up to the last space, strip trailing `, ; : - – —`, append `...`. Result is never longer than 160.
   - Null, undefined or blank input returns an empty string.
3. `buildEventFallbackDescription({ name, venue, area, city })` returns `{Name} at {Venue}, {Area}, {City}. Dates, line-up and tickets on Bachata Calendar.` joining only the parts that exist (no double commas, no "undefined"). Empty name returns an empty string.

Table tests in `eventSeoText.test.ts` (Vitest, `it.each`), each written first and run against an empty stub to see it fail:
- Title: area+city; no area (city only); no city and no area (name + brand); festival UK (`Name | London | Bachata Calendar`); festival abroad where the name holds the city (city Budapest, country Hungary, name "Budapest Bachata Festival": city dropped, title `Budapest Bachata Festival | Hungary | Bachata Calendar`); festival abroad where the name holds neither (`X | City, Country | Bachata Calendar`); festival with a city and no country; name holds the area ("Soho Bachata Night" with area Soho: area dropped, city kept, `Soho Bachata Night | London | Bachata Calendar`); name holds the city only; "Oval" not matched in "Removal Party"; "London" inside "London Bridge Social" with area Monument keeps the city (`London Bridge Social | Monument, London | ...`); a 61-character result drops the brand; a name over 60 characters is never cut; double spaces collapsed; accents and curly quotes untouched; empty name; every title test also asserts the string contains no `undefined`, `null`, `| |`.
- Description: markdown stars; emoji including skin-tone and joiner sequences; flags; a bold-maths-letter sample; a link; line breaks; curly quotes and pound signs kept; 5,662-character input ends with `...` and is at most 160 characters and ends on a whole word; exactly 155 characters is returned whole; blank and null input; text that is only emoji returns an empty string.
- Fallback description: all parts; no area; no venue; no city.

## Do NOT touch
app/routes/event.tsx, any other route, loader, head or sitemap file, scripts/**, src/**, tests outside the two new files, supabase/**, migrations, workflows, .env*, any file not listed under Files. Do not add a switch or env value here.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Tests-only plus one pure module: no Phone QA section (delete it). Say in the PR body that nothing calls these functions yet. The new tests must be shown failing against an empty stub before the real code (state it in the PR body).
