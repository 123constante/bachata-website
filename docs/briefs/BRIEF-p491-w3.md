# P491 W3: poster question screens (name, city, role, photo)

Size: 4 files 400 lines
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc
Build from: `docs/design/setup-profile/SPEC.md` (on the branch): screens Name, City, Role, Photo. CSS, markup and text verbatim.
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w3.md`.

## Inventory first
Append the four screens to `docs/design/setup-profile/INVENTORY.md`: every element and text, one row each,
with where you built it, and a coverage count. (Docs do not count against the file cap.)

## One logic, two looks
`src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx` already plans the missing questions, saves on
every Next, checks a prefilled city, replans, handles photo busy and requests a city. Do NOT copy that logic.
Export it (hook or render prop, your choice) so today's `Dancer4Flow` and the new poster screens share it.
Today's screen must render and behave exactly as before: `Dancer4Flow.test.tsx` passes unchanged.

## New component (not wired into any page in this slice; W3b wires it)
`src/modules/setup-profile/PosterQuestions.tsx`, styles in `setupProfile.css` under `.spf`.
Props: those of `Dancer4Flow` plus `onBackFromFirst: () => void`.
- Top row: round bordered Back arrow (`.bk`, `{ARROW}`) on every question, counter "N of M" (`.n`).
  Back on question 1 calls `onBackFromFirst`. Browser Back steps the same way (question by question).
  While the photo is checked or uploaded, both Back paths are blocked.
- Name: one input styled `.f`, placeholder "First name". Button off with "Enter your first name to continue."
- City: search input ("Search your city"), rows as `.f`, picked row `.f.sel`. Before typing show the existing
  chip cities as rows. Existing search and error lines stay. "Not listed? Message us and we add your city"
  opens the existing city request (same send, same failure and "pick the nearest for now" lines).
- Role: three rows Leader / Follower / Both, saving the same values `DanceRolePicker` saves.
- Photo: the existing `AvatarUpload` behaviour (same upload, same checks), shown as the `.face` circle "Tap to add".
  Button off with "Add a photo to continue."
- Button "Continue" (also on the last question), "Saving&hellip;" while saving, one tap only. A failed save shows
  the existing `SAVE_FAILED` line in `.err` above the button; the typed or picked answer stays.
- A long city list scrolls; the button stays reachable at 390x664 and 360px wide. No sideways scroll.
- Explicit px sizes. HTML entities in JSX.

## Tests
One table test `src/modules/setup-profile/PosterQuestions.test.tsx`: each question renders, disabled reason,
save sent per step, failed save keeps the answer, Back (arrow and browser) including question 1, photo busy,
double tap, only missing fields asked.
Run the lint chain, unit tests, `npx tsc`, and report any red with its output.
`knip` is expected to flag the unwired new file; do not work around it.

Handover: `docs/handover/p491-w3.md`, 15 lines max, with "Not verified".
