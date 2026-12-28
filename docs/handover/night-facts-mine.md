# Handover: night facts on the my-night screens (dt_de2adc2853b2)

Brief: `docs/briefs/night-facts-mine.md` on `brief/night-facts-mine` (blob 196167c04). Branch `claude/night-facts-mine`.

Done: brief items 4 to 6, except the three points under "Needs a decision" below.
Next steps: allow-list the one file, connect the two parts that need files outside the brief, paste the PR body below if the PR still says TO FILL.

tsc run on 46bf504: 0 errors in branch files (the commit after it is docs only).

## PR body

## Summary
Nights, the public dancer page, My tickets and the thanks page now link to the exact date a person holds, and show that date's venue, address and usual event name where the brief asks. A reply without the new keys looks the same as today.

Also fixed: on the Nights screen, a long venue name pushed the whole page wider than the phone. It happened before this change too (measured 518px on a 390px screen); it now fits at 390 and 320.

## Needs a decision
1. **Dancer-area isolation is red (one file).** The brief names `src/modules/tickets/ticketCheckoutModel.ts`, which is not in `scripts/dancer-area-isolation-allowlist.json`, and bars `scripts/**`. Add that file to the list.
2. **The ticket card's "Back to the event to try again" link is built and tested but not connected.** It needs one line in `src/modules/dancer-app/screens/tickets/useTicketCard.ts`, which the brief does not list: `orderCardView(state, reading?.eventId ?? null, free, reading?.eventPath)`. Until then it opens the event without the date, as today.
3. **The Home going card has the dated link, but not the address or usual event name.** Those need `homeGoing.tsx`, `homeParts.tsx` and the Home card files, which the brief does not list.

## Choices to check
- My tickets keeps its own "Event page" link, so the venue block shows only Map (no second link to the same page).
- On Nights, when the usual event name shows, the date and venue line wraps instead of being cut with dots.
- The thanks page shows the venue only for a paid order.
- The flyer is not used: the brief names no flyer line on these screens.

## Six situations
- Signed out: public page and thanks page walked signed out; My tickets still asks for sign-in (existing tests).
- No signal: error and retry code unchanged (existing tests); no images were added.
- Reload or Back: same reads; event page and Back walked from Nights.
- Second save: n/a, nothing new is saved.
- Account type: no role branch added.
- Off or not loaded: old replies tested on every screen: no empty lines, "null" or dead buttons.

## CI steps run locally
| Job | Result |
|---|---|
| typecheck: tsc | 0 errors |
| typecheck: rpc-typing, wallclock-brand | red, output identical on main |
| unit-tests: full suite | 45,672 passed, 17 failed in 5 files; the same 5 files give 17 failures on main in this sandbox |
| unit-tests: hook lint | pass |
| unit-tests: dancer-area isolation | RED, 1 file (see above) |
| knip, BOM, mojibake, integrity | pass |
| architecture: legacy tables, legacy RPCs, image widths, going RPCs, P3 specs, artifact policy | pass |
| architecture: lint:architecture, check:images strict, onboarding write doors, P3 refusal reasons | red, output identical on main |
| perf-budget: build, chunk cycles | pass |
| perf-budget: bundle budget, first-load requests | cannot measure here; same on main |
| perf-budget: lazy route CSS | red on main too (31 names); this branch adds NightFacts.css and drops profileSheet.css |
| e2e smoke | 148 passed, 7 failed: 5 fail the same way on main (account delete, ambassador queue, sign-up photo x3); the other 2 (ambassador queue) passed on a re-run |
| e2e P3 walks, SEO, Lighthouse, guard self-tests | not run |

## Verified on real data
- Shapes surveyed: read-only counts on prod. 21 dates people are going to and 5 ticket dates: all have a venue, postcode, http(s) map link and a site path with the date in it; 1 has no address, 2 have their own title; longest address 47 characters, longest title 44. 4 tickets have no date of their own (they keep the plain link). Orders: 40 paid, 13 expired, 2 refunded.
- Checks run: 14 reply shapes on each screen (own title, no address, no map, old reply, unsafe map links and paths, odd values), plus a browser walk with made-up data in the same shapes.
- NOT verified: a real person's signed-in screens; the production values of the site's switches.

## Phone QA
- Sizes checked: 390x844 and 320x844, nothing wider than the screen on Nights, Home, My tickets, thanks page (paid and failed) and the public dancer page; Map buttons at least 44px tall.
- Walked: Nights to the event page and Back; Home going card; My tickets with a full, no-address, old-reply and undated ticket; thanks page; public page.
- Not verified: a real phone; the Vercel preview (its address could not be read from the sandbox); opening Map.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiE8c3DSP38SecW134x
