# New event page, part A: the one-page draft shell (ledger rows create-4-steps, early-draft)

Size: 5 files, 400 lines
Repo 123constante/bachata-website, base main. Behind a NEW flag, off.

The owner mockup is ONE page (a draft event with bottom sheets). Live create is a 4-step wizard. Part A builds the page only; the sheets come in parts B to E.

## Specs (frozen mockup, 390x844, px exact)
On this brief branch: `docs/briefs/new-night/night-blank.json` and `docs/briefs/new-night/early-draft-saved.json`. Each lists every element with box, font, colour, border, radius, padding, margin and gap. Read with `git fetch origin brief/new-night-a && git show origin/brief/new-night-a:docs/briefs/new-night/night-blank.json`. Build from these values, not from this description.

## Inventory first
BEFORE building, write INVENTORY.md (in the PR body, not a sixth file): every field, state and option of this page from the admin app, the current Website (`CreateStepsV2`, `CreateFlow`, `useCreateSave`) and the public event page, each with file:line, GAPs listed. End it with a coverage count (items found, built in part A, left for parts B to E, GAP).

## Files (only these)
1. `src/lib/featureFlags.ts`: add `organiserMatchCreate: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_CREATE === 'true'`, same style as `organiserMatchStates`.
2. `src/modules/organiser/p3/new/CreateFlow.tsx`: flag on = render `NewNightPage` where `CreateStepsV2` / the form is rendered today, after the same start gate (same `kind`, `organiser`, `pageCount` props). Flag off = unchanged.
3. New `src/modules/organiser/p3/new/NewNightPage.tsx`.
4. New `src/modules/organiser/p3/new/newNight.css`, every rule scoped under the page root class.
5. New test `src/modules/organiser/p3/new/__tests__/newNightPage.test.tsx`.

## Page, top to bottom (see the two JSON files)
- Header: `< My events` link (use HTML entity `&lsaquo;`, arrow `aria-hidden`), green saved tick `Saved` (only when a server row holds the draft and the last save succeeded), dashed `Draft` pill.
- Big title: the date line, or `Pick a date` when none. Under it the name, or `Name your event`.
- Dashed button `+ Add a class or party`.
- Chips: `Venue`, `Tickets`, `Flyer` (3 across), `Video`, `Description` (2 across).
- Two tiles: `0` `Guests`, `0` `In the raffle`.
- Rows: `Name`, `Date`, `Music`, `Organisers`, each with its value or `None yet` and a chevron. Organisers shows the chosen organiser page name.
- Footer pinned at the bottom: `Go live`.
- No grey Back bar and no bottom nav on this page. Reuse the existing way of hiding them; if none, a `:has()` rule scoped to the page root in `newNight.css`.

## State and saving (reuse, no copies)
- Draft: `CreateDraft` from `model.ts`, restored the same way `CreateStepsV2` `bootDraft` does (export and reuse it rather than copy, if that needs no sixth file; otherwise say so in the PR).
- Saving: `useCreateSave` with early save ON when `organiserMatchCreate` is on (also when `organiserDraftV2` is off). Nothing typed means no server row and no leave prompt. Typed input is never lost: keep the sessionStorage draft.
- Server refusal or no signal during the early save: show the same refusal card / `NoSignalBanner` and Try again that `CreateStepsV2` shows.
- Sheets: keep `const [sheet, setSheet] = useState<SheetId | null>(null)` with `SheetId = 'name'|'date'|'session'|'place'|'price'|'flyer'|'video'|'words'|'gaps'`. Every chip, row and button calls `setSheet` with its id (Music and Organisers: no sheet yet, render the row as plain, not a button). Render nothing for a sheet that is not built. Do not add files for later parts.
- `Go live` calls `setSheet('gaps')`. It never saves or publishes in this part.

## Tests
Flag off: today's create unchanged. Flag on: blank page shows `Pick a date`, `Name your event`, 4 rows, no `Saved`, no server call. A restored named draft with a created server row shows the name and `Saved`. A refused early save shows the refusal and keeps the typed name.

## Rules
HTML entities in JSX (no raw Unicode punctuation). Font stack says `"Inter Variable"`. px sizes, not rem. 44px minimum tap targets. Do not touch density-excluded files. PR body from the template, flag off.
