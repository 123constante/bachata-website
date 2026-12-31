# Organiser app: screen match against the drawing

Branch `claude/organiser-app-match`. Brief: `docs/briefs/BRIEF-organiser-app-match.md` (branch `brief/organiser-app-match`). Look and words only: no change to reads, saves, refunds, permissions or routes. No database change, no switch.

## What was changed

- Line heights, label and note sizes, hot rows' small text, button heights, lone chevrons, "Delete draft" (17px drawn, 44px tap): now as `spec/*.md`.
- Bar: line 58px from the bottom, words spaced round (was 64px, equal thirds). Only on the screens that draw their own title; the other organiser pages keep the old bar.
- Switch: "2 answers left" (the other areas keep "2 things left").
- Bell: "No photo yet. It is the first thing dancers see."
- After creating a live event: the dark strip says "Your event is live." (it matches the create flow's words by text; if `RESULT_COPY.live` changes, change `CREATED_LIVE` in `app/parts.tsx` too).
- Refunds: "Refund started." and "Request declined." are the dark strip (6 seconds), not a line in the page.

## Cases (main states, 390x844)

"Matches" = same boxes, sizes and words. The drawing was rendered in Segoe UI; the app uses the device's system font, so letter shapes and widths differ by a pixel or two everywhere. That is not counted. Names, counts and dates come from the fake data.

| Case | Result |
|---|---|
| events-day | matches |
| events-ordinary | matches |
| events-after | matches |
| events-draft | matches |
| events-none | matches |
| events-two | matches |
| events-cancelled | matches |
| events-error | differs: no Money in the bar for the owner. With the home read failed the role is unknown, and the shell (`r4/R4Shell.tsx`, not in this job) hides Money. |
| events-day-manager | matches |
| events-ordinary-manager | matches |
| events-cancelled-manager | matches |
| events-first-live | differs: the screen and words match, but after creating, the app lands on the new event's screen, not Events (a route, left alone). |
| bell | matches |
| bell-empty | matches |
| switch | differs: a second organiser page on the login also gets a row (drawn only in the bell). |
| event-fri-day | matches |
| event-fri-ordinary | matches |
| event-fri-after | matches |
| event-fri-two | matches |
| event-roof | matches |
| event-sun | matches |
| event-mine | matches |
| event-cancelled | matches |
| event-cancelled-manager | matches |
| event-cancelled-refund-all | matches |
| event-cancelled-refunded | matches |
| tickets | differs: extra row "Orders and all ticket settings" (kept on purpose). |
| people | differs: first names only (kept on purpose). |
| people-no-match | matches |
| who-is-in | matches |
| past | matches |
| draft-two-left | matches |
| draft-one-left | matches (the drawing's "drawn elsewhere" strip is the mockup's own) |
| draft-ready | matches (same) |
| draft-delete | matches |
| draft-manager | matches |
| draft-live | differs: the newly live event's row shows its date, drawn "Live". |
| money | differs: rows show dates (kept on purpose). |
| money-none | differs: extra line "No ticket money yet..." (kept on purpose). |
| money-error | differs: as events-error. |
| refunds | differs: first names only (kept on purpose). |
| refunds-confirm-refund | differs: first names only. |
| refunds-confirm-decline | differs: first names only. |
| refunds-empty | matches |
| more | differs: extra row "Account" (kept on purpose). |
| more-manager | differs: extra row "Account". |
| more-error | differs: as events-error. |
| team | differs: first names; extra row "Invites and recent changes" (both kept on purpose). |
| team-manager | differs: as team. |
| team-add | differs: with 2 or more pages the page's name is shown under the title. |
| team-add-picked | differs: as team-add, and Door picked says why "Find them by name" is off. |

32 match, 19 differ.

## Not fixed: Money in the first loading bar

A manager still sees Money in the bar of the very first loading screen. That bar is drawn by `src/components/profile-loading/ProfileLoading.tsx`, outside this job's file list, before the organiser app's stylesheet has loaded, so it cannot be overridden from inside the app. The app's own loading states already show no Money (checked). Fix: in `OrganiserFrame` draw Events and More only, and change the two tests in `profileLoading.test.tsx` that expect three words.

## Six situations

No read, save, route or permission changed.
- Signed out: the guard is untouched.
- No signal: the error states are the same components.
- Reload or Back: the new-event words are cleared from history, as other messages are.
- Second save: refund and put-live locks untouched; their tests pass.
- Account type: owner sees refunds and money; a manager sees none, except the word in the first loading bar (above).
- Off or not loaded: unchanged.

## Tests changed

None.

## Verified

- Chromium, 390x844, app run by the dev server with faked Supabase answers: all 51 main-state cases captured, laid beside the drawing and diffed. After the last CSS changes all 51 were captured again with no load error.
- 320 wide: all 51 cases, nothing spills sideways.
- tsc (`tsconfig.app.json` and root): no errors.
- Unit: 49325 passed, 17 failed in 5 files; the same 17 fail on clean main (4 files need a live database, plus `integrityCouldNotRun`). Organiser app tests: 119 passed.
- Browser specs: 26 P3 and 7 smoke tests fail; the same ones fail on clean main in this sandbox. None opens an organiser app screen.
- Pass: knip, dancer-area isolation, mojibake, integrity, hook lint, legacy tables and RPCs, image widths, P3 specs not skipped, going RPCs, chunk cycles, build.
- Red both here and on clean main, same output: `npm run lint` (8 of 40 links), image audit, onboarding write doors, P3 refusal reasons, runtime architecture, RPC typing, wall-clock brand, bundle budget, first-load requests, lazy route CSS.
- Not run: document weight (needs a preview deploy).

## Not verified

- A real phone, Safari, and a signed-in run against live data.
- Production data shapes: no query was run. The fake data follows the drawing's cases.
- A real refund.
- Error, loading and offline looks (left alone on purpose).
