# Handover: page-details row (P575), ticket dt_c24d217b25ae

Code is done at 4b683033070c42e2e2a6ca0960822f00c5abc75e. Nothing left to build.

One step is open: the PR description. This session could not write it (GitHub GraphQL is refused and the
task forbids `gh api`). Paste the block below over the bot's placeholder body.

Also seen: the first "Bot PR for cloud branches" run for this branch (51211952570) was cancelled after
about 5 minutes and opened no PR. This commit's push triggers it again.

---

## Summary
Organiser Home hid the "N details missing" row for most organisers (P575):
- it waited on the onboarding "things left" banner, which is not drawn on Home;
- the Match home hid it whenever "N answers left" existed, even with More closed (the default).

The row is now hidden only while "N answers left" is on screen (More open). `R4HomeMore`'s open state is controlled by `R4HomeMatch`. No markup, size, colour or word changes. Because `DetailsRow` is shared, the classic and V2 homes also stop waiting on the banner.

## Tests
New `detailsRowHome.flag.test.tsx`. Against the old code: (a) onboarding things left, (b) More closed with answers left, and (c, d) More open then closed all FAILED; "More open with no answers left" passed. All pass now.

The obsolete status cases were removed from `DetailsRow.test.tsx` (the "things left holds the row back" behaviour is what this fixes). The new file keeps a status mock so case (a) still means something against the old code.

## Verified on real data
- Shapes surveyed: read-only counts 2026-12-23, organiser_profiles by status: 53 live (2 no logo, 43 no About, 44 no year, 22 no website), 1 draft, 1 archived. Brief's count: 59 of 73 live owner/manager seats have answers left.
- Checks run: vitest src/modules/organiser (620 files, 18992 passed, 2 skipped); tsc -p tsconfig.app.json (0 errors); check:knip (no new); check:mojibake; npm run lint (8 links fail; the same commands also fail on origin/main); browser walk at 390x844 and 320 wide with faked organiser data.
- NOT verified: signed-in walk against production; Ricky's phone; npm run build and the e2e gates locally (left to CI).

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: Match home with 3 answers left and 3 details missing: More closed (row shows), More open (answers line only), closed again (row back). No sideways scroll.
- Not verified: a real phone; the classic and V2 homes in a browser.

tsc run on 4b68303: 0 errors in branch files.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBQmYpA3yk2VwKzcNg
