# Brief: fix(tickets, raffle, organiser, privacy): four leftovers from the hunt reviews
Brief-version: 2
Branch: claude/hunt-leftovers-web1
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 9 files, 220 lines
Design: existing screens, same look. Words and disabled states only.

## Goal
No switch that acts on an unread value, no stale door answer, no advice to remove a good promo code, and a privacy page that names every outside service the map and venue search call.

## What main lacks
- A superseded admit does not re-check -- grep: superseded in src/pages/RaffleDoor.tsx
- Privacy page names no map provider -- grep: ArcGIS in src/pages/Privacy.tsx
- Privacy page names no venue search provider -- grep: Photon in src/pages/Privacy.tsx

## Files
- src/modules/organiser/p3/v2/NightBody.tsx
- src/pages/RaffleDoor.tsx
- src/modules/tickets/promo.ts
- src/pages/Privacy.tsx
- tests beside them

## What to build
1. NightBody "no door" switch (near line 509): disabled until the date detail has been read (dt undefined reads as off today). Also: a chip tapped while loading gives no feedback; if you can name the chip from the code, disable it while loading, else say so under Not verified.
2. RaffleDoor admit(): if the reply is superseded (mine !== latest.current, an account change during Admit), call check() again once, so the view reflects the settled admit.
3. promo.ts: sold_out, not_on_sale and organiser_not_onboarded are not the code's fault: add them to NOT_THE_CODE so neither line says to change or remove the code. A changed ticket or count must still let the buyer apply again. night_ended wording must also fit a festival day ticket ("this date").
4. Privacy.tsx: add one plain sentence each for Esri ArcGIS (map tiles, src/modules/home-map/basemapTiles.ts) and Photon (venue name search from the browser; confirm the host and what is sent from the code, and say only what the code shows). Keep the style of the Cloudflare paragraph. Use HTML entities for punctuation.

## Tests (each red on unfixed code first)
- Switch disabled before the read lands.
- Superseded admit triggers one more check.
- The three promo refusals never tell the buyer to remove the code.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.

## Six situations
- Signed out: raffle door and privacy page work as today.
- No signal: switch stays disabled with no read; door shows its error state.
- Reload or Back: the door re-checks on load as today.
- Second save: the switch stays disabled while its save is pending.
- Account type: an account change at the door re-runs the check.
- Off or not loaded: no no-door switch or promo field means nothing changes.
