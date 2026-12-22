# Handover: cf-og (SPIKE 3, do not merge) -- dt_b40735563f4c

Report: `docs/review/cf-og-report.md`. Branch `claude/cf-og` (from `claude/cf-spike2`).

## Done
- `workers/sharp-shim.ts`: Workers-safe sharp subset (jsquash wasm codecs + resvg + omggif); aliased for CF_WORKERS builds.
- Stub + og-spike deleted; `/__spike/og` removed from `workers/app.ts`.
- Found and handled: workerd `/tmp` is per request (font path cached by the renderer goes ENOENT); shim falls back to bundled TTFs.
- Compare script: 22/22 cases render, same dims as real sharp. CF build passes; workerd returns 200 image/jpeg on live events (text card).

## Left / next steps
- DRAFT PR not opened: the routine forbids `gh api`, and porcelain `gh pr` is refused here. Owner: open a DRAFT PR
  from `claude/cf-og` titled "SPIKE 3, do not merge" with the body below.
- Cover card inside workerd from a live cover: NOT PROVEN (media host unreachable here) -- check on the deployed bc-spike-tmp.
- `kind=image&src=` rejects a Supabase-storage URL in ~1 ms on workerd -- not investigated.
- Emoji: shim draws tofu; decide (strip, or bundle an emoji font -- adds size).
- tsc: `tsconfig.node.json` has 1 pre-existing error in `vite.config.ts` (line 59, `emitFile`, from spike 2; same before this branch). `workers/` is in no tsconfig; checked standalone: `tsc --strict ... workers/sharp-shim.ts` 0 errors.

## PR body
## Verified on real data
- Shapes surveyed: event_series_p5 by lifecycle x type x cover extension (live party/festival/course/class webp, live party jpg, ended, archived, draft; covers on media.bachatacalendar.co.uk 73, Supabase storage 6); read-only SELECTs, counts only.
- Checks run: CF_WORKERS=1 react-router build (exit 0); local workerd /api/og/card on 5 real series ids x default/tall (10/10 200 image/jpeg, no redirect); node workers/spike-compare-cards.mjs with 2 real prod covers (22/22 render, same dims as real sharp); wrangler deploy --dry-run (gzip 4134 KiB); check:mojibake.
- NOT verified: cover card inside workerd from a live cover (media host blocked in sandbox); live-site pixel compare (blocked); edge CPU time; real deploy; emoji on Vercel sharp.

Spike, no UI path changed (no .tsx/.css), so no Phone QA section.
