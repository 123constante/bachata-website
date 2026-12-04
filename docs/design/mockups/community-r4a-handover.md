# Handover: Mockup R4-A (ticket dt_ab9ffc347429)

Status: work DONE and pushed. **The PR is NOT open** and needs opening by the owner or orchestrator.

Why: in this cloud session `gh pr create` is refused (GraphQL blocked, HTTP 403) and the only
route left is `gh api`, which the task prompt forbids ("Never run gh api"). The GitHub connector
also failed to connect. I did not work around the rule.

## Next step (one click)
1. Open https://github.com/123constante/bachata-website/pull/new/claude/mockup-dancers-r4a
2. Title: `Mockup R4-A: Meet the Community, Need pills to pages`
3. Body: paste everything under "PR body" below. It already passes
   `scripts/check-pr-real-data-verified.mjs` (exit 0) and `scripts/check-pr-phone-qa.mjs`
   (exit 0, no UI path, so the Phone QA section is left out on purpose).
4. Delete this handover file in the PR if a one-file diff is wanted. Never merge on the worker's say-so.

## Done
- `docs/design/mockups/community-r4a.html` built from the R3-A file; pill row added per the brief.
- Walked in headless Chromium at 390x844; all four prototype checklist items pass.
- tsc run on fc7b078: 0 errors in branch files (no .ts or .tsx touched). `npm run check:mojibake` clean.

## Left
- Open the PR (above). PR checks per job: none have run, because no PR exists.
- `scripts/prepush-check.mjs` does not exist here; checked by hand: PR body label lines exact;
  no SQL, no new entry-point scripts.

## Not verified
- Pill counts (32 / 27 / 53) are copied from the brief, not re-queried.
- Real photos: the media host is blocked in the sandbox, so every card showed its gold initial.
- A real phone, iOS Safari, widths other than 390.
- Vercel preview URL: not fetched (previews serve the app, not files under `docs/`).

## PR body

## Tap table

| pill | destination | prototype |
| --- | --- | --- |
| Find a teacher 32 | Teachers page | `href="#"`, toast "Goes to: Teachers page" |
| Book a DJ 27 | DJs page | `href="#"`, toast "Goes to: DJs page" |
| Find an organiser 53 | Organisers page | `href="#"`, toast "Goes to: Organisers page" |

## Summary
- Mockup only: one new self-contained file, `docs/design/mockups/community-r4a.html`. No file under `src/` changed. Do not merge on my say-so; the owner judges it on a phone.
- Starts from the finished R3-A mockup (one grid, 4 columns, raffles look, role label per card, same real data array). The only change is a row of 3 gold-outlined pills under the two buttons, in the visitor's words, each opening that role's own directory page (placeholder) and showing the real count it leads to.
- Pill idea tested here: **Need pills to pages** (the pill names what the visitor needs, not the role).
- Fold note: the pill row adds 46px. The first row of people is still fully visible at 844px tall (first card spans 306px to 454px), and most of rows 2 and 3 too.
- Sideways note: at 390px the three pills are 478px wide in total, so the third pill ("Find an organiser") is cut off at the right edge and the row slides inside itself. The page does not scroll sideways (document and frame scroll width both 390).
- Preview: the Vercel preview for this branch serves the app, not files under `docs/`; open the file from the branch to look at it: https://github.com/123constante/bachata-website/blob/claude/mockup-dancers-r4a/docs/design/mockups/community-r4a.html (download or open raw in a phone browser).

## Prototype checklist
- [x] Opens at 390px, no sideways scroll, 4 columns, raffles look unchanged
- [x] The pills from the spec are visible and 36px high
- [x] Filters still work, Clear filters works
- [x] Differs clearly from the other pill ideas (needs in the visitor's words, each with a count and an arrow, leading out to pages)

## Verified on real data
- Shapes surveyed: no new query. The file reuses the R3-A data array unchanged (read-only prod snapshot 2026-12-04: 15 dancers, 8 DJs, 8 teachers, 8 organisers, merged to 33 cards). Pill counts are the prod counts given in the brief (Teachers 32, DJs 27, Organisers 53).
- Checks run: headless Chromium walk at 390x844 (4 columns, 33 of 33 shown; 3 pills each 36px high; each pill tapped and its toast read: Teachers page, DJs page, Organisers page; pill row slid to the third pill with page scroll staying at 0; role Teacher gives 8 and shows Clear filters; Teacher plus Madrid gives 1; DJ plus Madrid gives the empty state with its Clear filters button; both Clear filters buttons return to 33); `npx tsc --noEmit -p .` 0 errors; ASCII-only check on the file; `npm run check:mojibake`; no .ts or .tsx file touched.
- NOT verified: the pill counts were not re-queried against prod, they are copied from the brief. Real photos did not load in the cloud sandbox (media host blocked), so the walk showed the gold-initial fallback on every card; photo rendering is unchanged from R3-A. Not looked at on a real phone, iOS Safari, or widths other than 390.

Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBfETLuj721zHZ87pV
