Stamp ripple scale 4.5 to 8; distance ("miles") view widens column 44px to 70px, 28px number. Flag `homeFestivalRows`. Look-only.

## Verified on real data
- Shapes surveyed: none (look-only, no data or query change); shapes covered in tests: mi null (div), mi 12.4 / 0.8, nearMe tilde, updated vs distance mode.
- Checks run: vitest home-map (229 pass; 1 failure `allEventsList.city` 'Bristol, 0 rows' fails identically on main in full-suite order, passes alone), tsc --noEmit 0 errors, check:mojibake.
- NOT verified: real prod data shapes, INVENTORY doc skipped (not briefed in this run), number of 3+ digits (125) fit in 70px by arithmetic only, ripple clipping at 8x checked by reading CSS (no overflow:hidden ancestors in row) not in browser.
## Phone QA
- Sizes checked: 390x844 NOT walked in a browser this run (lead's job per brief); jsdom unit tests only
- Walked: no page or flow walked; only vitest jsdom render of EventRow in both stamp modes
- Not verified: 390x844 walk, title wrapping, time line vs column, ripple reach

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDMCJp9c4RRYWnXFMY
