fix(claim): Copied toast on screen, no finish-profile hop on a claim-link sign-in (claim anyone)

Fix-of #3352. Brief: docs/briefs/claim-anyone-fixbatch.md (branch brief/claim-anyone-fixbatch).

- People waiting: the "Copied" toast is portalled to document.body, so `fixed bottom-[16px]` pins to the screen, not the bottom of a long page.
- AuthCallback: a first sign-in heading to a claim link (URL returnTo, else the stored pending one) no longer arms the /finish-profile hop when VITE_ENABLE_CLAIM_ANYONE is on. Switch off: unchanged.

## Verified on real data
- Shapes surveyed: none from prod (no DB read needed: both fixes are client-only); the walk used 40 prod-shaped rows (teacher/dancer/DJ name, pair, open link, photo/no photo) mocked at the Supabase boundary.
- Checks run: npx vitest run src/pages src/modules/teacher-claim (68 files, 1284 pass); new tests failed on unfixed code (4 hop + 1 toast) and pass now; npx tsc --noEmit 0 errors in branch files; check:mojibake; check:integrity.
- NOT verified: a real claim-link sign-in end to end on a preview; Vercel preview URL (api.vercel.com blocked from the worker sandbox).
## Phone QA
- Sizes checked: 390x844 (local Vite, switch on, Supabase mocked)
- Walked: /admin/teachers-unclaimed with 40 rows, scrolled to the last, Copy link: toast top at viewport y=791, on screen, child of body.
- Not verified: real phone; the claim-link sign-in landing in a browser.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBHymEeYBGvzpG5oNe
