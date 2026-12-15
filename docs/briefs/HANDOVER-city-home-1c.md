# HANDOVER city-home-1c (probes follow "/" when HOME_ON_ROOT is on)
- Added a `/` probe (200 = on, 307 to `/city/london-gb` = off, anything else red) to deploy-production-trial and post-merge-prod-alarm, a `home / renders clean (switch on or off)` synthetic test, and `/` in the synthetic-ssr-monitor failure text.
- Both switch states pass; `/city/london-gb` probes are unchanged (200 in both states until PR2's 301).
- check-doc-weight, check-lighthouse, perf-ab, preview-shots stay on `/city/london-gb` until PR2.
