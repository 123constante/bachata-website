## Summary
A flyer pasted in the admin app for ONE night of a repeating event or course is now saved on that night only. The sheet says so: "It takes the place of the flyer on Sat 19 Dec only." No feature switch and no database change; undo = revert this PR.

**Address for the admin app** (open with `window.open`, keep the opener):
- one night: `/account/p3/events/<series id>?night=<date id>&pasted=1`
- whole event, as before: the same address without `night`

The message exchange is the one from #3924: the page posts `{ type: 'bc-flyer-ready' }`, the opener answers once with `{ type: 'bc-flyer', file: Blob }`.

## What happens
- Repeating event or course with `night`: one step, `occurrence.set_override` with `cover_image_url` on that date, through the editor's own save. Undo puts back the date's own flyer. The event is not written.
- "Keep the old one" shows when the night or the event has a flyer, else "Not now". The date line shows in both cases.
- `night` that is unknown, empty, past or cancelled: no sheet, nothing is saved. The editor opens as it does today: a cancelled night shows its cancelled page, an unknown or past one shows the next coming date. The pasted picture is not used and the page does not say why.
- Dates still loading: no sheet until they are here. If they cannot be loaded, no sheet and no save.
- Night cancelled elsewhere while the picture uploads: the sheet stays, says "Could not save it. Your flyer is still here.", and nothing is saved.
- The night is read from the address once, when the editor opens. Moving to another night while the picture is on its way does not change which night it is for.
- One-off, festival and an address without `night`: same as today.
- After the save or Close, `pasted` leaves the address and `night` stays.
- A course that is still a draft opens in its own course screens and shows no sheet, as today.

## Six situations
- [x] Signed out: the sign-in return keeps the full address, `night` and `pasted` included (same path as #3924, not walked here). Nothing is sent.
- [x] No signal: said on the sheet, the picture stays, "Use this flyer" tries again.
- [x] Reload or Back: nothing was saved and nothing says it was.
- [x] Second save: button off while sending; one upload and one save however often it is tapped.
- [x] Account type: the sheet follows today's editing rights.
- [x] Off or not loaded: the screen as it is today; never a save to the whole event.

## Verified on real data
- Shapes surveyed: production, read-only counts of dates: 107 repeating events (2,150 coming dates, 58 coming ones cancelled, 132 coming with no event flyer, 274 dates with their own flyer), 29 courses (88 coming dates, 1 cancelled, 45 with no event flyer, 1 own flyer), 20 festivals, 375 one-offs. Every date with its own flyer also lists it in its changed keys, none is blank. 1 repeating event has over 100 dates in all, none has over 100 coming.
- Checks run: full unit suite: 48,510 passed, 17 failed in 5 files; main fails the same 17 in this sandbox. Typecheck (npm run typecheck and npx tsc --noEmit -p .): 0 errors. Build passes. ESLint on the 3 files, hook lint, unused code, dancer-area, mojibake, images, integrity and legacy tables pass. 12 of the new tests fail without the change.
- NOT verified: a real save against production, and the real admin app sending a flyer. Red here and on main too: lint:architecture (51 on both), check:rpc-typing, check:wallclock-brand. Red here, not compared with main: check:lazy-route-css. check:bundle-budget and check:first-load-requests could not measure in this sandbox. End-to-end specs were not run.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill.
- Walked: the real sheet with its real save code in Chromium, a real second window sending the picture, made-up event data and a fake server: night with and without an old flyer, refused save then retry, no signal then retry, cancelled night, unknown night, no night, one-off.
- Not verified: a real phone, the Vercel preview (the sandbox cannot reach Vercel, so no preview address here), and the sheet inside the full editor page.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBwQYgfxWuZRWNHCzh
