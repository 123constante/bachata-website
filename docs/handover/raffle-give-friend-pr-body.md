## Summary
- A winner can send their free night to a friend; the friend opens `/raffle/gift/:token`, signs in, adds a WhatsApp number if needed and picks a night.
- Screens are the approved ones from `prototype/raffle-friend`. KeepMeIn and Email are unchanged.
- **Safe before the server job lands.** Without `can_give` and the `raffle_give_*` functions, winners see today's screens. The signed-out gate cannot read a win, so it asks `raffle_give_offer_v1` once: no answer (or slower than 2.5 seconds) means today's gate.
- The friend link's token is hidden in error reports, like the other private links.

### The drawn screen file (68c06ae)
`screens/GiveScreens.tsx` is now the drawn file: **14 of 90 drawn lines changed or gone (limit 14), 13 added (limit 15)**. States, data and variants are in `screens/GiveStates.tsx` and `give/giveExtra.tsx`. The drawing under `prototype/` is unchanged.

### For the owner to decide
1. **"Keep my night" on the send page only goes back**, as the brief says. If a link is already out, the friend can still accept it. "Cancel and keep my night" is the button that takes it back.
2. The drawn gate drops today's "Why sign in? Do not forward this link" note.
3. The drawn gate shows "Pick by Friday 8 January". That date is not known before sign-in, so the live card keeps "Sealed. Sign in to open it."
4. A friend who accepted and reopens the link signed out sees "Someone else got it first". Signed in, they go to their own free night.
5. A signed-out person opening a *gifted* win's link also sees "Give it to a friend" on the gate. After sign-in it is gone.

### Small additions to the drawing
- "That did not work. Try again.", "That number does not look right. Check it and try again.", and "Copy this link: ..." when the phone refuses to copy.
- A win given back once already shows no "Pick another event for me", because the server refuses it.
- When no night was picked, "Alex has your free night" has no second line, because there was no ticket.

### For the server job to match
- The brief does not name the key for the given night's date. The page reads `night.start_local`, then `given_night` (a date or ready text).

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-30. 202 wins with no night picked yet (133 with no account linked, 69 linked), 23 with a night picked, 30 no-shows, 2 attended, 50 cancelled, 18 released. 14 people have 2 or more wins, one has two open at once. The `raffle_give_*` functions and new keys were not on production at that time. No new survey for 68c06ae (screen layout only).
- Checks run: on 68c06ae, unit suite 48,256 pass, 20 skipped, 17 fail (same count as at 033d832c, where they also failed on clean `main`: live database or TypeScript path). Raffle and dashboard tests 890 of 890, unchanged. `tsc -p tsconfig.app.json`: 0 errors in branch files. Build, knip, dancer-area isolation and mojibake pass. `npm run lint`: 7 of 40 links red, the same 7 as clean `main` here.
- NOT verified: anything against the real server functions; CI results on this head; the e2e suites; `pre-ship`; the Vercel preview build (`check:lazy-route-css` runs there: the raffle card styles may sit in a new chunk name, add it to `LAZY_ONLY_ALLOWED` if it fails).

## Phone QA
- Sizes checked: 390x844 and 320x844, 19 gift screen states at both. Only the dashboard "given away" card measured 2px wide of the page, inside a test padding that is narrower than the dashboard's; its styles are unchanged.
- Walked: the gift screens alone, from a temporary page with made-up data in Chromium: send (plain, failed, by hand), I can't come, waiting, given away, friend offer signed out, gate, You won, pick link, number, keep me in, a dead end.
- Not verified: the full routes with a server, a real phone, the real WhatsApp app opening, copying in Safari.

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Gate: Claim my free night | Sign in, back to the win link | prototype |
| Gate: Give it to a friend | Sign in, then the send page | prototype |
| You won: Choose my night | Pick a night | prototype |
| You won: Can't go? Give it to a friend | Send page | prototype |
| Pick: Can't use it? Give it to a friend | Send page | prototype |
| I can't come: Give it to a friend | Send page | prototype |
| I can't come: Pick another event for me | Gives the night back, pick list (as today) | prototype |
| I can't come: Keep my event | Dashboard (as today) | prototype |
| Send: Send on WhatsApp | Makes the link, WhatsApp, then dashboard | prototype |
| Send: Copy the link | Makes the link, dashboard with "Link copied" | prototype |
| Send: Keep my night | Back | prototype |
| Waiting: Send the link again | Send page, same link | prototype |
| Waiting: Cancel and keep my night | Cancels, ticket stays | prototype |
| Given away: Go to my dashboard | Dashboard | prototype |
| Friend: Get my free night | Sign in if needed, accept, then the win link | prototype |
| Friend: No thanks | Home page | prototype |
| Number: Continue | Accepts with the typed number | prototype |
| Dead ends (all six): Go to the home page | Home page | prototype |

Preview: not known yet; the Vercel bot posts it on this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCa5RgQMffnpSu7asC
