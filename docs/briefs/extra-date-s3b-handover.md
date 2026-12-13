# Handover: extra date S3b (PR #3163, branch claude/extra-date-s3a)

Done: AddDateForm.tsx, addDate.css, EditorV2 wiring (flag organiserExtraDate, weekly events, not on the every-week tab), 17 tests. Small signature fix: AddDateAction in shared/addDate.ts is no longer exported (knip).
Left: browser walk at 390x844; real-data survey; editing of blocks/tiles (next slice); PR title still says no screen, PR body must be replaced with the text below (gh was not used).
Inferred copy: the two note lines are cut off in the spec files; I wrote 'Filled in like your usual event. Change only what is different on this date.' and 'Online tickets go on sale for this date as soon as you add it.'
tsc run on HEAD: 0 errors in branch files.

## PR body to paste

## Verified on real data
- Shapes surveyed: none read from prod this run (Supabase not queried). Shapes come from shared/addDate.ts rules (live, ended-without-rule, paused, draft, festival, ten extras) and the admin_event_workspace_p5 fields S3a parses.
- Checks run: vitest src/modules/organiser (v2 + shared) green; tsc -p tsconfig.app.json 0 errors in touched files; check-knip PASS (565/565); check:mojibake clean; eslint 0 errors.
- NOT verified: no prod-shaped data, no flag-on run against the real RPC.
## Phone QA
- Sizes checked: none (390x844 walk not done).
- Walked: nothing in a browser; the form is covered by the render tests only.
- Not verified: every visual spec (48, 49, 02, 05, 12-15, 21-24, 26) in a real browser; floating button above the bottom bar; phone Back closing the form; sign-in round trip.

## Inventory (coverage 22/22 items built)
Button: show/blocked(paused, finished, ten extras)/hidden (EditorV2 + AddDateForm.tsx AddDateButton). Form: Close, title, note, Date (min/max), session blocks, Venue/Price/Flyer/Description, online line, main button (Add day / Adding... / Try again / Sign in again), problem line, Open that date, Bring it back.
