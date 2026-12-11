# Brief: Home match, fix last two layout diffs (stmore, stpay, draftphoto)
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 3 files, about 80 lines

## Goal
Fixture-walk at head 4403fecef (fix2) diffed against plans/specs/night-timeline/<case>.png: layouts now match in 7 of 9 cases (remaining ~4% is text smoothing only, leave it). Two cases still differ in layout. Fix ONLY these.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option: end the PR body with "0 new fields, 0 new states, 0 GAP".

## Diffs found (live vs mockup)
1. stmore and stpay (17% and 4.8%). Live shows the "Send it to your group chats" card; mockup shows stmore "Stripe needs more from you" / "Tickets still sell. Give Stripe what it asks for." / "Open Stripe" and stpay "Money is not reaching your bank" / "Tickets still sell. Stripe is not paying out yet." / "Open Stripe". Cause: r4StripeCardOf (r4StripeCardModel.ts) returns null for a connected row (charges_enabled true) unless flag organiserGuardsB is on, and the walk build has it off. Do NOT change r4StripeCardModel.ts or its flag logic (other screens use it). In R4HomeMatch.tsx build the card itself for this case: when stripe state is connected, payouts_enabled === false, flag stripeNudgeV2 on, role can set up payouts, face selling/saleoff and focus night not a draft: kind more if details_submitted !== true else pay. Keep the existing ST copy. The preview build also has organiserTicketing on.
2. draftphoto (9.7%). Mockup: Drafts block lists exactly two rows "Spring salsa social / Not live yet &middot; Sat 12 Dec" and "Untitled event / Not live yet", NO Delete buttons (viewer is a manager), then the line "Only the owner can delete a draft." under the box, then "Next 3 events". Live lists "Spring salsa social" and "Bachata Fridays / Not live yet &middot; Fri 11 Dec" and no note. The focus night (the draft the top card is about) is NOT a row in the Drafts list, but it still counts in the total (draftnight mockup says "See all drafts (4)" with 3 rows shown: d1, d2, d3). So: draftsOf-style list in R4HomeMatch.tsx must drop the focus draft from the shown rows while total keeps counting it (do not edit r4HomeV2Model.ts; filter in R4HomeMatch). Fixture: draftphoto series must be DRAFTS(null).slice(0, 3) (focus dn + d1 + d2); draftnight stays as is and must keep matching. Make sure the manager note renders (owner false on shown rows) and no Delete buttons.
3. Re-run the r4 vitest folder; add rows for stmore card text, stpay card text, draftphoto drafts rows + note.

## What main lacks
- extends: the Drafts block, the Stripe-state cards and the short invite copy on the flag-on Home -- grep: See all drafts

## Files
- src/modules/organiser/p3/r4/R4HomeMatch.tsx (new on branch claude/match-home)
- src/modules/organiser/p3/r4/__fixtures__/homeFixture.tsx (new on branch claude/match-home)
- src/modules/organiser/p3/r4/__tests__/homeFixture.flag.test.tsx (new on branch claude/match-home)

## What to build
0. Write INVENTORY.md first (admin + Website + public, file:line); report the coverage count at the end. Existing INVENTORY.md at repo root already covers this screen: read it.
1. Read INVENTORY.md rules, the stmore, stpay, draftphoto, draftnight specs, the files above. Build to the spec text, sizes and colours exactly (font stack must say "Inter Variable").
2. Run tsc and the r4 vitest folder; add a vitest row per fixed diff (invite line text, stcheck card text, draftnight Drafts block).
3. Flag organiserMatchHome stays OFF everywhere. Flag OFF = nothing changes.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
