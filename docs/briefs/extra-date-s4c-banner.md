# Extra date S4c: a link to a removed date says it is no longer on

Size: 4 files, 220 lines
Design: frame 39 of the extra-date mockup (all values below are extracted from it)

Base: `main`. Flag `organiserExtraDate` (`src/lib/featureFlags.ts`). With the flag off nothing may change, and no new request is made.

## What happens now
An organiser can remove an extra date. A dancer who has the old link (`?occurrenceId=<removed id>`) gets the next night instead, with no word that their night is gone.

## What must happen
On the public event page (`src/modules/event-page/bento/BentoPage.tsx`), when all of these hold:
- the flag is on,
- the URL asked for an `occurrenceId`,
- the loaded `snapshot.occurrenceId` differs from it (check in `useEventPage` / `useEventPageQuery` that an unknown id really does resolve this way; if it resolves to an error instead, handle that path too and say so in the handover),

call the existing database function `removed_extra_date_v1(p_occurrence_id uuid)`. It returns a date (`YYYY-MM-DD`) or null, and is granted to anon and authenticated. It is not in the generated types: call it the way `festivalEventQuery.ts` calls `event_view_p5`. Do not edit `types.ts`.

- **A date comes back:** show the screen below in place of the event tiles and the sticky action bar. Keep `GlobalLayout` and its breadcrumbs.
- **Null, or the call fails:** the page renders exactly as today.
- **While the call is pending:** show the page's existing loading state, so the other night does not flash first.

## The screen (frame 39, 390x844)
Use px, not rem (the site's root font size is about 13.5px). Font family `'Inter Variable', Inter, system-ui, sans-serif`.

- Container: background `rgb(23, 17, 14)`, text `rgb(245, 237, 230)`, padding `10px 16px 20px`, fills the screen height.
- Banner: text `<Weekday> <day> <Month> is no longer on.` e.g. "Tuesday 15 December is no longer on." 15px / 600, line-height 20.25px, color `rgb(122, 82, 0)`, background `rgb(253, 243, 220)`, radius 12px, padding `10px 12px`, margin `0 0 12px`. `role="status"`.
- Title: the event name. 23px / 700, line-height 31.05px, margin `6px 0 12px`. It is the page's `h1`.
- Button: full width, height 52px, background `rgb(201, 168, 67)`, text `rgb(23, 17, 14)`, radius 14px, padding `0 14px`, margin `0 0 10px`, 15px / 700. Left: `Next date: <Weekday> <day> <Month>`. Right: `&rsaquo;`.

The button opens the same event page with `occurrenceId` set to the night the snapshot resolved (same path, client navigation), which then renders as normal.

Show the button only when that night is in the future and not cancelled, and the series is neither paused nor ended. Otherwise show only the banner and the title.

Dates: use the existing wall-clock helpers in `src/lib/time/wallClock` (stored times are London wall clock; do not convert through the browser timezone). The returned date is a plain calendar day; format it without a timezone shift. Add the year when it is not the current year, as the organiser dates list does.

## Tests
Put the screen in its own component under `src/modules/event-page/bento/`. Cover: flag off (no call, page unchanged); id matches (no call); differs + date (screen, button text and target); differs + null (normal page); differs + call error (normal page); pending (loading, not the other night); next night cancelled, past, or series ended or paused (no button).

Do not edit organiser files: another session works on them. Use `&rsaquo;` and other HTML entities, never raw Unicode punctuation.

Write `docs/briefs/extra-date-s4c-banner.handover.md`: what was done, what was not verified.
