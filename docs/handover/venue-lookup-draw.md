# Venue lookup drawing: handover

Brief: `docs/briefs/venue-lookup-draw.md` (branch `brief/venue-lookup-draw`). Ticket `dt_0554243620db`.
No PR: the brief says not to open one. A drawing for the owner to approve; nothing saves.

## See it
- Pictures: `prototype/venue-lookup/shots/` (every case at 390x844; S1 and S2 also `-320`; S7 also `-more`, the lower half).
- Live: `npx vite -c prototype/venue-lookup/vite.config.mjs`, index page lists every case; `?case=<name>`.
- Re-walk: `node prototype/venue-lookup/walk.mjs`.

## Cases drawn: 24 of 24
- S1: s1-empty, s1-loading, s1-slow, s1-error, s1-list, s1-wider
- S2: s2-found, s2-blanks, s2-failed
- S3: s3-empty, s3-failed
- S4: s4-one, s4-several (both have "No, it is a different place")
- S5: s5-button, s5-not-creator, s5-blanks, s5-filled, s5-shared, s5-saving, s5-changed
- S6: s6-facts, s6-none
- S7: s7-facts, s7-none

Walk: 24 cases at 390x844 and 320x640, 0 with sideways spill, cut text or page errors.

## Screen files changed outside the brief's list
None. `VenueDirectionsCard.tsx` and `VenueEntity.tsx` are unchanged: today's venue page already shows station,
parking, accessibility, website and phone, and hides blanks, so S7 is the real page on made-up data.

## Choices for the owner to check
- New screens are reached only by new optional props (`finder`, `draw`, `fix`, `facts`); the app passes none.
- S6 shows the real venue block in the site header, not the whole event page.
- S7 wheelchair is the existing "Accessibility" note, and parking and accessibility sit under "Good to know".
  There is no station type on the venue page beyond the roundel and "Nearest station".
- S4 with several matches is titled "Is it one of these?".
- "found / check / add it": in "Type it in" and "Fix venue details", filled boxes have no label; blanks say "add it".
- Wheelchair choices drawn: Step-free, Some steps, Stairs only.
- Signed out: not drawn; the existing sign-in gate is unchanged.
