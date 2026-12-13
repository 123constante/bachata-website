# ev-b3 A1: Description sheet with AI help (new event page)

Size: 5 files, 350 lines
Design: owner-approved frozen mockup; every frame's text and CSS is in `docs/briefs/ev-b3-a1-frames.md` (frames `ev-v-desc*`).

Read this brief and its frames file with `git fetch origin brief/ev-b3-a1 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly. `v2/NightCard.tsx` also renders `AboutSheet`: do not edit it, and keep every new prop optional.
- Keep new words in the sheet, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation or emoji.
- CSS sizes in px from the frames (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed text is never lost on any error (save or AI). A control that cannot work is disabled with a reason. Unchanged text sends no save.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Write `INVENTORY.md` (scratch file, do not commit): one row per frame: what draws it, what data reaches it, which taps open it, GAPs. End with a coverage count and paste it in the PR body. `ev-v-desc-saved` is the night page after saving: it already exists, only check the save lands there.

## Build
Files: `v2/AboutSheet.tsx`, new `v2/aboutMatch.css`, `v2/NightBody.tsx`, `v2/EveryBody.tsx`, new `v2/__tests__/aboutMatch.test.tsx`.

- Full-height sheet: "x" close, title "Description", "Publish change" (does what Done does today, including the back-to-usual rules). Keep "back to the usual text" reachable where it shows today.
- Night mode shows "This changes <date> only."; usual mode does not.
- "Write it for me" and "Tidy my words" call `supabase.functions.invoke('event-describe', { body: { mode: 'write' | 'tidy', text, facts } })`.
  - `facts`: `{ name, day?, start?, end?, venue?, music?: string[], sessions?: string[] }`. `name` is required. Every string at most 200 characters; leave out what you do not have. NightBody and EveryBody pass the facts they already hold (no new queries).
  - `tidy`: disabled when the box is empty ("To tidy, type or paste something first."). The server refuses more than 600 characters: disable and say "Tidy works on up to 600 characters."
  - While running: both buttons disabled, "Writing &hellip;" or "Tidying &hellip;". One call at a time. Closing the sheet drops a late reply. Do not overwrite text the organiser typed while waiting.
  - Success `{ ok: true, text }`: put it in the box, show the frame's line and "Put my words back" (restores the exact previous text). Nothing is saved until "Publish change".
  - Refusal `{ ok: false, reason }` comes back with a non-2xx status, so read the JSON from `error.context`. Words: `unauthorised` "Sign in again to use this."; `not_organiser` "Only organisers can use this."; `daily_limit` "That&rsquo;s all the AI help for today. It comes back at midnight."; anything else (`bad_input`, `ai_failed`, network) "That didn&rsquo;t work. Your words are unchanged. Try again."
- Links line under the box when the text holds web links ("2 links. Dancers can tap them." with the tick from the frame; singular for one).

## Test
Table-driven: each mode and each reason, put-back, empty and over-600 tidy, typed text kept after a failure, unchanged text sends no save, facts sent for night and usual mode, flag off renders today's sheet.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
