# hunt-w3-b100-web: hidden test dancers (B100)

Branch `claude/hunt-w3-b100-web`. Code head `d549ee0`. The PR is NOT open: this worker may not run `gh pr` or `gh api`.
Open it at https://github.com/123constante/bachata-website/pull/new/claude/hunt-w3-b100-web
with the title "fix(dancers): hidden test dancers stay out of the list and the sitemap (B100)" and the body below.

**Before merge, check one thing:** is `VITE_ENABLE_COMMUNITY_PAGE` on in Vercel? If it is, `/dancers` shows the
Community page, which this PR does not change and which still lists the three hidden profiles.

---

tsc run on d549ee0: 0 errors in branch files under `tsc -p .`; `-p tsconfig.app.json` shows only the missing generated `./+types/dancers` module.

## Summary
- `/dancers` (server links and client list) and the sitemap's `/dancers/:id` URLs drop the ids from `dancer_directory_hidden_ids_v1()`.
- A hidden dancer's page is `noindex` (no 404). If the hidden-ids read fails, the page renders and is edge-cached briefly; the list shows its failure state; the sitemap errors.
- `/teachers/:id` URLs and their slug and lastmod data are unchanged.
- One existing test fake changed (`app/routes/personPages.partialSnapshot.test.ts`): it answered every unknown function with the teacher result, so it also failed the new read. It now answers the new function on its own. No assertion changed.

## Other public lists from dancer_profiles (not changed)
- `src/modules/community-page` (`get_all_profiles_v1`, flag `communityPage`): returns all 3 hidden profiles, each with a photo.
- `src/components/CommunitySpotlight.tsx` (on `/discounts`): newest 5 dancers; none of the hidden ones is among them today.
- `list_public_djs_v1`: no hidden id today. Search (`search_public_*`) and the teacher lists were not checked.

Preview: not retrieved (Vercel is blocked from the worker sandbox).

## Verified on real data
- Shapes surveyed: read-only counts on prod: 402 active dancer profiles; the RPC returns 3 ids, all active and with a photo; 3 of them in get_all_profiles_v1; 0 in the DJ list; 0 in the newest 5.
- Checks run: 8 new tests (all 8 red on unfixed code, green after); full unit run 1790 files with 22 failures, 5 of them the test fake above (fixed, rerun green) and 17 that fail the same way on untouched main (network-bound contract tests and integrityCouldNotRun); knip, dancer-area isolation, mojibake; browser walk on faked database responses.
- NOT verified: live site and Vercel preview (both blocked); whether the Community page flag is on in production; CI jobs on GitHub; the walk used made-up rows, not prod rows.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: /dancers on the local dev server, with one hidden id (not shown, others shown) and with a failed hidden-ids read (retry box, no rows); no sideways overflow.
- Not verified: a real phone; the profile page in a browser (covered by loader and meta tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDJmhfWfUJYW9Cr6XM
