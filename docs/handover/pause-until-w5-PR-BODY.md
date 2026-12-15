pause-until W5: one year rule (longDay) for every pause date, public banner "On hiatus · PAUSED", paused card header. All behind flags.pauseUntil; flag OFF renders as main.

## Verified on real data
- Shapes surveyed: prod read-only counts: 2 paused series (1 recurring weekly with 53 future scheduled nights to 2027-12-15 and no back_on; 1 one_off with no rule and no back_on); year rule table covers same-year, next-year, >183 days, today, leap day, Dec 31 to Jan 1.
- Checks run: vitest organiser/p3/v2 + event-page/bento (1935 passed); tsc 0 errors in branch files; check:mojibake clean.
- NOT verified: browser walk (sandbox SSR cannot reach Supabase, Vercel API blocked); perf-budget build; full lint chain.
## Phone QA
- Sizes checked: 390x844 not reached (see Not verified).
- Walked: none in a browser; component tests pin the banner, card header and sheet labels text.
- Not verified: rendered 390x844 walk of banner, paused card and sheet; hero date tile on a paused page.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCWg3HyHktmocAJ3cF
