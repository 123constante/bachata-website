# Brief: dancer's own name mirrors public name (Website)

Repo: Website. Branch: claude/dancer-displayname-web. Max 3 files: `src/modules/dancer-app/api/publicName.ts`, its existing test, one new matrix test. No other files.
Size: 3 files, 120 lines

## Problem
`ownPublicName` (Me, Edit, avatar initial) mirrors `get_public_dancer_names_v1`. The DB brief (build-dancer-displayname-db.md) changes that RPC so the typed display name wins over first+surname. The client mirror must follow, or Me shows a different name from the public page.

## Change
In `ownPublicName`: rule = typed display name (trimmed, non-blank) wins; if `hide_surname_publicly` is true it is cut to first name only (use `first_name` if set, else first word of display_name, as today); blank/whitespace display name = not set, fall back to first_name + surname (surname dropped while hidden); nothing = `NO_NAME_YET`. `ownInitial` follows automatically.
Rewrite the header comment (lines 4-11): say it mirrors the RPC after the display-name-wins change, and that it supersedes review S6 (2026-10-15). Keep the UUID/no-id rule in `renderPublicName` untouched.

## DO NOT
Edit `src/lib/publicName.ts`, `resolvePublicName`, or any list/page reader. They already put `public_name` first, so they follow the RPC. No new surfaces.

## Test
New matrix test (tests dir convention of the repo): display set/blank/whitespace/null x hide on/off x first set/null x surname set/null, including July ("July", first "Selma Julieta", surname "Salazar" -> "July"). Update the existing test cases that assert the old full-name-wins rule. RUN THE MATRIX ON UNCHANGED CODE FIRST and show the display-wins rows fail, then fix.
Also assert: `ownInitial` = first letter of the same name, "?" when none.

## Rules
Use HTML entities in JSX (no JSX touched here). Source files >2 KB go via scripts/safe-edit.py. Run `npm run test:unit` for these files and `npm run lint`. PR body from template, "Verified on real data" block, honest "Not verified". Flag-free: this only changes a pure function; it must land together with the DB change (order does not matter, both are consistent).

## Done
PR open from claude/dancer-displayname-web, checks green.
