# Handover: S1-W2 Page name (dispatch dt_6544f9f61699)

Branch `claude/organiser-s1-w2-page-name`. **PR NOT OPENED**: this session can open a PR only with `gh api`, which the owner rule forbids ("Never run gh api"). Needs owner/orchestrator: open the PR from this branch with the title and body below (both body checkers exit 0 on it).

Title: `feat(organiser): S1-W2 Page name row and step, manager reason on Review, No page yet`

- Done: brief items 1-6, tests, one review round (3 fixes), a 390x844 walk.
- Left: open the PR, CI checks, Vercel preview URL in the body (no Vercel token here), the flag-ON walk on the Dell.
- Next: W3 (create flow + Status sheet); the Settings rename should move to `renameFailureOf` / `NAME_TOO_LONG` (shared cause, below).
- tsc run on ff54a26: 0 errors in branch files.

---

## Summary
S1-W2 (PR 2 of 3; W1 = #3000; W3 = create flow + Status sheet, not here). Brief: `brief/organiser-s1-w2-page-name`.
- **Page name row and step.** `REVIEW_ROWS.org_name = row('Page name', 'name-page')`, a new `PageStep` `'name-page'` (title "Name your page", helper "The name dancers see on the calendar.", reason "Type a name to save."). One input (`p3-ob-inp`, `maxLength={NAME_MAX + 20}`, placeholder "Page name", prefilled with the held name), one footer button "Save". It saves through the Settings rename's own function (`writes.rename` = `organiser_profile_update_p5_v1 { p_organiser_id, p_patch: { name } }`, pageApi.ts:129); no second writer. Diff-first: an unchanged name sends nothing, and the button is off with "Change the name to save it.". On success it invalidates `PAGE_STALE_KEYS` (includes `['p3-ob-status']`) and returns to Review. `pageRowPath('name-page') = ['name-page']`, so Back and the % bar behave like the other single-step rows.
- **Errors** (text under the box, `role="alert"`, `p3-ob-err`, typed name kept): taken; over 80 (client check first, plus server `name_too_long`); `permission_denied`; signed out (authentication_required / JWT expired / PGRST301: Settings' "Please sign in first." plus a Sign in link back to Review, which keeps the refused-event `back`); any other `name_*` = "That name did not work. Try another."; network or anything else = "No signal. Your text is kept. Try again.". Double tap sends once (a ref guard, plus "Saving&hellip;" with the button off).
- **Manager reason on Review.** When the seat on this page is not owner and the page is not live (and the person is not admin), Go live stays grey (`aria-disabled`) with the reason "Only the page owner can put this page live." (`NOT_OWNER_LIVE`; the `not-owner` refusal text is now built from the same constant). The seat comes from `useP3Home` `organisers[].role` (organiser_home_v1 `m.member_role`, read on prod). Seat unknown (home not loaded) behaves as today.
  - pageModel.ts `reviewCopy(s, deployed, seat?)` (~line 466), `NOT_OWNER_LIVE` (~line 458), `goLiveRefusalCopy` not-owner case.
  - OnboardingFlow.tsx: `<ReviewScreen seat={home.data?.organisers.find((o) => o.id === orgId)?.role}` (~line 305), `ReviewScreen` prop and `reviewCopy(shown, goLive.deployed, seat)` (~lines 1012-1033).
- **"No page yet" instead of endless loading.** OnboardingFlow.tsx ~line 242: `if (status.isSuccess && !rs) return failed('page', 'You don’t have a page yet. Find or create one first.', exit, 'No page yet', GO_TO_HOME)`. While the status read is pending, loading stays. A status error still shows "That didn’t load". `failed()` gained an optional action label.
- **F3.** A unit test that `REAL_PAGE_READS.status` calls `organiser_new_rules_on_v1` and rejects when it errors or answers no boolean. statusQuery.ts was already pinned by W1's switchList matrix.

Mockup values (read with getComputedStyle at 390x844): title 24px/800 #a8461a; helper 14px #5f5248; input 52px, radius 999px, padding 0 20px, 17px, 1px solid #8a7d71; error 14px/600 #b3261e; reason 14px #5f5248 centred; button 52px, 999px, 17px/700, #f0703a with #1d0a03 text; disabled #f1ebe5 with #5f5248 text. All match, so no CSS changed. The only difference: the button's horizontal padding is 0 18px, which the mockup does not give.

Review round (one, `/code-review medium`). Fixed: sign-in dropped `back`; unknown `name_*` showed "No signal"; Save's `aria-describedby` pointed at a hidden node. Kept as the brief specifies: (a) a manager with rows left sees the owner reason, not "Finish the N things left"; (b) "No page yet" also shows for an admin opening a page through `?o=` that the status read has no row for (before this it loaded forever). Shared cause, not fixed here (outside the brief): Settings' rename (SettingsSheet.tsx:31-49) still maps refusals with `selfServeErrorCopy` and says "Keep the name under 80 characters". It should move to `renameFailureOf` / `NAME_TOO_LONG` in pageModel so there is one copy.

All harmless with the switch OFF: `org_name` comes from the server only when ON. The OFF lists are unchanged (W1's switchList "OFF equals main exactly" matrix stays green).

## Verified on real data
- Shapes surveyed: read-only SELECT on prod `stsdtacfauprzrdebmzg`, counts only. Switch `organiser_new_rules_on_v1()` = false. Seats in entity_members (organiser): 48 manager rows (2 users), 28 owner rows (25 users). 2 member rows have no organiser_profiles row (the "No page yet" shape). Every page (53) is `live`, including all 47 pages with a manager. Longest page name is 34 letters. `organiser_home_v1` returns `role` = `entity_members.member_role` (owner wins over manager). `organiser_profile_update_p5_v1` raises `organiser_name_taken`, `name_%`, `permission_denied: ...` and `authentication_required`.
- Checks run: new `pageName.matrix.test.tsx` (33 cells: row, empty/unchanged/valid/taken/81 letters/other name problem/no permission/signed out x3/offline/other/double tap + slow answer/Back; seat x lifecycle x admin x left; no page row / pending / error; F3). It went red on main (20 failed) and is green here. Existing matrices are green: pageModel, reviewRows, pageRowPath (org_name added), graceCount, switchList, goLive, and all of `src/modules/organiser` (523 files, 18,405 tests). `tsc -p tsconfig.app.json`: 0 errors in branch files. `npm run check:mojibake`: clean. A browser walk at 390x844 used the OrganiserFake harness with the switch ON (see Phone QA).
- NOT verified: switch ON on prod (it is OFF; the flag-ON walk happens later on the Dell). A real rename on prod (no writes). Every CI job step run locally (only the unit, tsc, mojibake and eslint-on-touched-files steps were run; eslint shows one existing `set-state-in-effect` error at OnboardingFlow.tsx:130, a line this PR does not touch). The Vercel preview walk (no Vercel token in this session).

## Phone QA
- Sizes checked: 390x844 (Chromium, light theme)
- Walked: Review (owner, draft, Page name row) -> Page name step (unchanged, 81 letters, taken, then double-tap Save) -> Review with the row gone; manager draft Review (grey Go live + owner reason); status with no page row -> "No page yet" -> Go to Home; offline rename (text kept). No horizontal scroll, no tap target under 44px, and computed styles match the mockup values above.
- Not verified: dark theme, 320x568, a real phone, the Vercel preview.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiD8DCxcbGZZhsdiwJf
