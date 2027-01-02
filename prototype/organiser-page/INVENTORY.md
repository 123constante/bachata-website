# Public organiser page: what is on it today (read from origin/main 2027-01-02)
Order: hero (logo, name, city, type, bio if any, "Managed by the organiser" badge), stats strip, Get in touch, The team, claim card, Next events, Past events / Recently hosted, "Something wrong?" link, footer.
- Stats (organiserStats.ts): Next night (if a date), Nights hosted (5+), Running since (founded year, or estimate over 1 year). Strip hidden when none. Failed feed = dash. "Next night" taps to Next events.
- Get in touch (OrganiserGetInTouch.tsx): WhatsApp, Instagram, Website, Email rows, each with open + Copy. Missing value = no row; no rows = no section. Read failure = line + Try again.
- Team: faces with flags, tappable. Failure line.
- Claim card: "Is this you? ... Sign in to claim", unclaimed only, behind self-serve flag. Also other claim states (PublicClaimCard).
- Next events: month divider, ticket card (date stub, weekday + time, countdown chip "in 3 days", name, venue, "View event", flyer 58px). Weekly series = stacked card "N dates / See dates" opens a sheet. No dates: "No dates announced." + Browse events. Failed: error + retry.
- Past events (PastHighlights.tsx): "N events hosted", six stubs (flyer, weekday, date, venue), year chips, See all (PastFullList).
- Owner (signed in, can edit): pencils, Complete your page card, Create an event, extra slots.
- Page colours: near-black brown, cream #F6F1EA, gold #E7BE6E, Cormorant Garamond headings.

## Real shapes (54 active organisers, read-only 2027-01-02)
25 no upcoming dates; 1 has nothing at all; 18 have 1-5 past; 30 have over 6; max 215 upcoming, 108 past.
No public phone: 7. Instagram: 53. Website: 32. Public email: 2. Past without flyer: 2 of 1329.
