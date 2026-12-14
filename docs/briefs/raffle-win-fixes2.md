# Raffle winner fixes 2 (P454-P459), behind a switch
Size: 5 files, 300 lines
Design: https://claude.ai/artifact/J9wERwGYX5bg5DeAzFvCq6 (frozen; source in docs/design/raffle-win-fixes2/SPEC.md on this brief branch)
Branch: claude/raffle-win-fixes2, from main. One PR.

## Inventory first
Before editing, write INVENTORY.md in the PR body (not a committed file): every state of the home win card and of the raffle status pages, file:line cited, GAPs listed, ending with a coverage count.

## Files (only these)
1. src/lib/featureFlags.ts: add `raffleWinFixes2: import.meta.env.VITE_ENABLE_RAFFLE_WIN_FIXES2 === 'true',` with a one-line comment. Off = screens exactly as today.
2. src/modules/dancer-app/screens/home/homeRaffleWin.tsx
3. src/modules/dancer-app/screens/home/raffleWinModel.ts
4. src/modules/raffle-win/screens/StatusScreen.tsx
5. ONE new test file src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx (model, card, status pages; switch off and on). Do not edit existing tests.
No DB change, no migration, no new dependency.

## Changes (all only when flags.raffleWinFixes2)
A. Greeting, headline and the "Free entry to ..." line sit on the light page but inherit the card's cream ink (.hgl). Colour them: headline and "Free entry" line `var(--b-ink, var(--da-text))`, greeting `var(--b-mute, var(--da-text-muted))`. Card content keeps its cream ink.
B. Golden look ticket, 170px picture box, poster present and loaded: whole flyer, never cut. Blurred backdrop img (position absolute; inset -20px; width/height calc(100% + 40px); object-fit cover; filter blur(18px) brightness(.6); max-width none) under the flyer img (position relative; display block; width/height 100%; object-fit contain); box background #000, overflow hidden. Both alt="". No title inside the box. FREE ENTRY chip stays.
C. No poster, or the image fails to load (onError, reset when the url changes): today's gradient with the title. When scanned (attended), no title inside the box, so nothing sits under the stamp. With the switch on, stamp font size is 32.
D. Scanned win: raffle_my_wins_v1 returns it as win.state 'attended' with qr_token null, so parseMyWins skips it. Accept it as a card with attended true and qrToken '' while London today (londonTodayKey) <= the date part of night.end_local (fall back to start_local); no night or no date = no card. A locked win with a token anywhere in the list beats an attended one. parseMyWins takes the switch and today's key as arguments (stays pure); parseMyWinTokens unchanged.
E. Door view Back also reloads the wins (both card layouts), so a scanned winner sees "You're in". The card must not blank while reloading.
F. Load failed: show on ANY visit (not only fresh), also to signed-in non-winners. Replace the "Your dashboard" heading layout with one box, role="alert": margin 18px 12px (match the card's side margin in the real page if the parent already pads), border 2px solid var(--b-ink, var(--da-border)), radius 14, padding 14, background var(--b-stub, transparent), weight 600. Text: "Your free night didn't load, if you have one. Check your connection." Button "Retry": full width, min-height 44, margin-top 12, font 800 15px, no border, radius 12, background #ff6f5e, colour #2b0b05. Keep data-testid raffle-win-load-failed and raffle-win-retry.
G. StatusScreen: the page is min-h-[100dvh] below ~106px of site chrome (src/index.css .route-shell), pushing the button off a 390x844 screen. Switch on: below 768px use min-height calc(100svh - 106px - env(safe-area-inset-bottom)); at 768px and up subtract var(--app-header-h, 60px) instead. Check what actually wraps /raffle/win/:token and say so in the PR.
H. StatusScreen wording, switch on: "Message the organiser" becomes "Message us" everywhere on these pages (other: "... Message us if that was not you."; cancel: "... Message us if you think this is a mistake."; ended link; the mailto button).

Use HTML entities in JSX (&rsquo; &hellip;), explicit px sizes. Run the CI steps that apply before the PR; PR body from the template.
