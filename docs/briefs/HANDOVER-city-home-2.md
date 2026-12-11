# HANDOVER city-home-2 (301 /city/london-gb -> "/", switch LONDON_301, default OFF)
- New switch `LONDON_301=true` (Vercel env) + `HOME_ON_ROOT=true` = www /city/london-gb answers 301 "/" (query kept). Neither switch was turned on.
- ROLLBACK = `LONDON_301=false` ONLY. NEVER set HOME_ON_ROOT=false once the 301 has ever been live: "/" would 307 to /city/london-gb and a browser-cached 301 sends it back = loop. (`homeServedOnRoot` keeps "/" rendering while LONDON_301 is on.)
- Client `.data`: react-router strips ".data"/"_routes" before loaders; local dev (both on) `/city/london-gb.data` -> SingleFetchRedirect "/" 301, Playwright 390x844 one hop to "/", no loop. NOT checked on a Vercel deploy with the switch on.
- Owner-visible step after switch ON: `curl -IL https://www.bachatacalendar.co.uk/city/london-gb?utm_source=x` must show 301 -> /?utm_source=x then 200, and `curl -IL .../` 200 with no hop.
- PR NOT opened by the worker (gh pr/gh api not allowed in this run); branch claude/city-home-2 is pushed, PR body passes both label checks.
- Rollback = `LONDON_301=false` only. Sitemap, canonical and cache purge read raw `HOME_ON_ROOT` by design (review F4); they are not moved to the LONDON_301 rule.
- Rollback = `LONDON_301=false` only. Sitemap, canonical and cache purge read raw `HOME_ON_ROOT` by design (review F4); they are not moved to the LONDON_301 rule.
