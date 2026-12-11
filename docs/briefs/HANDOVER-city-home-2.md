# HANDOVER city-home-2 (301 /city/london-gb -> "/", switch LONDON_301, default OFF)
- New switch `LONDON_301=true` (Vercel env) + `HOME_ON_ROOT=true` = www /city/london-gb answers 301 "/" (query kept). Neither switch was turned on.
- ROLLBACK = `LONDON_301=false` ONLY. NEVER set HOME_ON_ROOT=false once the 301 has ever been live: "/" would 307 to /city/london-gb and a browser-cached 301 sends it back = loop. (`homeServedOnRoot` keeps "/" rendering while LONDON_301 is on.)
- Client `.data`: checked in react-router source (getNormalizedPath / stripRoutesParam), loaders see "/city/london-gb" with ".data" and "_routes" stripped, so the 301 fires on SPA links too. NOT checked in a live browser against a deploy with the switch on.
- Owner-visible step after switch ON: `curl -IL https://www.bachatacalendar.co.uk/city/london-gb?utm_source=x` must show 301 -> /?utm_source=x then 200, and `curl -IL .../` 200 with no hop.
