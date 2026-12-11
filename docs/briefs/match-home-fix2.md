# Brief: Home match, fix every diff found in the fixture walk (one batch)
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 5 files, about 380 lines

## Goal
The flag-on Home, drawn on the fixture page /account/p3/fixture/home?case=<case> at 390x844, must match the mockup frames. A Dell walk at head a48d2e28b shot all nine cases and diffed them against plans/specs/night-timeline/<case>.png (spec text in docs/design/match/home/<case>.md): 5.6% to 18.3% of pixels differ (limit 0.5%). The geometry of the header, the big card, the "Next 3 events" rows and the tab bar already matches. Fix ALL the diffs below in this one brief.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Diffs found (live vs mockup)
1. Waiting-invite rows (every case). Mockup: title "Marco hasn&rsquo;t joined yet" with a CURLY apostrophe (live draws a straight one); second line "Teaching Beginners class at Bachata Fridays on Fri 11 Dec." (short weekday and short month; live says "Friday 11 December."); for James the line ends "... on Fri 11 Dec. Their link has expired." (live drops "Their link has expired."). Fix the cause once in WaitingList (R4Home.tsx) or the helper it uses, and check the fixture invite data (INVITES in homeFixture.tsx: James needs the expired status the code uses for that sentence). Use HTML entities in JSX, never raw Unicode punctuation.
2. Stripe cases (sthalf, stcheck, stmore, stpay). The page draws the no-Stripe cards ("Turn on ticket sales" / "Send it to your group chats") instead of: stcheck "Stripe is checking your details" + "This can take a few minutes." + "Check again"; stmore "Stripe needs more from you" + "Open Stripe"; stpay "Money is not reaching your bank" + "Tickets still sell. Stripe is not paying out yet." + "Open Stripe"; sthalf per its spec. R4HomeMatch already has these titles, so the Stripe row is not reaching it: the fixture seeds ticketKeys.stripe(ORG) but the real hook (find it: useStripe or similar in R4HomeMatch / r4StripeCardModel) reads a different key or needs flag organiserTicketing / stripeNudgeV2 (both ON in the walk build). Find the real key and seed it in homeFixture.tsx; if R4HomeMatch itself ignores the row, fix it there.
3. draftnight and draftphoto. Mockup shows a "Drafts" section ABOVE "Next 3 events": three draft rows with a Delete button ("Spring salsa social / Not live yet &middot; Sat 12 Dec", "Untitled event / Not live yet", "Bachata workshop / Not live yet &middot; Sun 3 Jan"), then a full-width "See all drafts (4)" row, then "Next 3 events" with only the two live nights, then "2 things waiting for you". Live shows "Next 3 events" with the live rows and then 6 "Needs a place before it can go live." Add place rows under "things waiting". Compare with docs/design/match/home/draftnight.md and draftphoto.md and draw exactly that; the Drafts block is new in R4HomeMatch. Draft with no name shows "Untitled event" (live shows "No name yet").
4. Everything below the first card shifts when 1-3 are fixed (the "3 answers left" tile moves down); re-check after.

## What main lacks
- extends: the Drafts block, the Stripe-state cards and the short invite copy on the flag-on Home -- grep: See all drafts

## Files
- src/modules/organiser/p3/r4/R4HomeMatch.tsx (new on branch claude/match-home)
- src/modules/organiser/p3/r4/r4HomeMatch.css (new on branch claude/match-home)
- src/modules/organiser/p3/r4/R4Home.tsx (WaitingList only)
- src/modules/organiser/p3/r4/__fixtures__/homeFixture.tsx (new on branch claude/match-home)
- src/modules/organiser/p3/r4/__tests__/homeFixture.flag.test.tsx (new on branch claude/match-home)

## What to build
1. Read INVENTORY.md rules, the nine specs, the four files above. Build to the spec text, sizes and colours exactly (font stack must say "Inter Variable").
2. Run tsc and the r4 vitest folder; add a vitest row per fixed diff (invite line text, stcheck card text, draftnight Drafts block).
3. Flag organiserMatchHome stays OFF everywhere. Flag OFF = nothing changes.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
