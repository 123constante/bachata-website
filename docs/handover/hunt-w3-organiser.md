# Handover: hunt wave 3 organiser

- Branch: `claude/hunt-w3-organiser`. All 7 bugs are coded and tested.
- PR #3743 is the PR for this branch (per the review). Next: replace its body with the one below, then wait for CI.

## Fix round 1 (hunt_w3_organiser_r1_fixed)

- Review: `docs/review/3743-r1.md` on `claude/review-3743-r1` (reviewed head `934db23`, verdict BLOCK).
- Blocking finding (area-home pin in `organiserLinkSwapD3b.test.ts`): fixed in `7090a92`, which was already on the branch after the reviewed head. No new code change. With the old pattern: 1 failed, 5 passed. Now: 6 passed.
- **Open, not fixed (outside this round's file list): the B89 test can fail on a loaded machine, and it points at a real gap.** `teamR2Screens` "WhatsApp then Copy" failed once in the full `test:unit` run and passed 5 of 5 on its own. `copy` in `AddSomeoneR2.tsx` guards a double tap with `mint.isPending`, which only updates when the screen redraws. Delaying the redraw by 200 ms in the test makes a double tap create 3 links, not 2, every time. On a phone this needs two taps before one redraw, so it should be rare, but it uses up one of the 10 waiting links.
  - Fix, tried locally with the 200 ms delay (test passed) and then reverted: add `const copying = useRef(false);`, add `onSettled: () => { copying.current = false; }` to the `mint` mutation, and in `copy` use `if (mint.isPending || copying.current) return; copying.current = true;`.
  - If CI shows this test red before that fix lands, this is why.
- Checks at `f9935e6` (this round adds only this doc): `test:unit` 44,231 passed, 18 failed: the B89 test above, and 17 in five files that also fail 17 on main here (no database access, TS-helper precondition). `npm run typecheck`, `tsc -p .`, knip, dancer-area isolation, mojibake and hook lint pass. `npm run lint`: 8 of 40 links red; all 8 are red on main with the same output (one differs only by a file count). The branch merges cleanly with main `689f84b`; checks were not run on the merged result.

Title: `fix(organiser): hunt wave 3, seven editor, team and claim dead ends`

---

## Summary
Hunt wave 3, organiser editor, team and claim dead ends. One commit per bug; no database change.

| Bug | State |
|---|---|
| B79 no-door switch carried to the next night | Fixed. The night body is keyed by date, so every per-night control starts clean; the switch reads the server again after a save. |
| B83 past events stopped at 12 | Fixed. "Show older" adds 12 at a time until all are shown. |
| B86 double tap on Save said "Not saved" | Fixed in `saveNow`: a refused tap returns `busy` with no error text, so no caller can show a failure. Save date is off and says Saving during its save. Left: the Done button inside `SessionSheetV2` is not greyed out (file not in the brief); its second tap was already ignored. |
| B89 one-person manager link sent twice | Website half fixed: each WhatsApp or Copy tap makes its own link, and "This link works for one person." shows beside the buttons and on the class and teacher invite sheet. |
| B90 own used link was a dead end signed out | Fixed on the class, teacher and claim-anyone pages: "Already set this up? Sign in", with the way back to the link. It never says whose link it is. |
| B91 "Save and finish later" saved nothing | Fixed. It saves, then leaves. If it fails it stays and keeps the typing. Back is gone in the claim door, where it went forward. |
| B97 invite buttons hung offline | Fixed. One shared send for create, resend, remove and both teacher claim links: fails at once offline, 20 s limit, nothing fires on reconnect. |

## Left for others
- **Admin repo (B89):** organisers cannot remove a waiting team invite. Each tap now uses one of the 10 waiting links (each lasts 7 days), so ten taps can lock manager invites for up to a week. That revoke is still open.
- **B91:** the server refuses the whole About you form while the name, photo or contact is missing. A lone name or photo is saved through the profile&rsquo;s own write; a typed phone or email with no photo stays on screen with "Please add a photo of yourself". Skip still leaves. A partial save needs the admin repo.
- **B91:** Back on About you in `ClaimLinkPage` and `SelfSignupPage` still drops typing (hosts not in the brief).
- **B90:** `TeacherClaimPage` already shows "It's yours" for a linked profile and the team invite page already offers sign-in, so neither was moved to `linkState`.
- **B89:** the door invite already says "Each link works for one person" in its own words (file not in the brief).
- **B83, other silent list cuts seen:** team changes stops at 20 (`R4TeamR2.tsx:337`).

## INVENTORY.md
Screens and saves touched: 10 of 10 covered by tests.
1. Night editor: no-door switch. 2. Past events list. 3. Date sheet: Save date, classes save. 4. Every `saveNow` caller (second tap, second Undo). 5. Add someone: WhatsApp, Copy. 6. Class invite: create, resend, remove. 7. Teacher claim link: list and row. 8. Class join page. 9. Claim pages (anyone, teacher only). 10. About you.

## Tests changed, and why
- `ClaimAnyonePage`, `teacherClaim`, `teacherClaimSignup`, `classJoinPage`: signed out + used/claimed was pinned as a dead link; B90 asks for sign-in instead.
- `organiserLinkSwapD3b`: pinned a literal link on About you; it is now a button that navigates to the same path. The test was out of date, not loosened: the check against `ORGANISER_HOME_PATH` stays.
- `teamR2Screens` "mints ONCE": pinned the B89 bug itself.

## Verified on real data
- Shapes surveyed: read-only counts on prod: 488 series with past dates, 36 of them over 12, most 73 (tests use 1, 12, 13 and 73). Read the live `save_my_about_you_v1` and `organiser_raffle_nights_v1` (no row limit).
- Checks run: see "Fix round 1" above for the current results. The new tests fail on main and pass here. Build passed. check:images (strict) is red on main too. check:bundle-budget cannot read `vite.config.ts` (not touched here); not run on main.
- NOT verified: signed-in screens against the real server, a real WhatsApp share, a real phone, the Vercel preview, CI on GitHub, `/code-review` (the independent review is r1 above). The repo git hooks did not run: they are not executable in this clone.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways scroll.
- Walked: used class link and used claim link signed out (Sign in opens /auth with the way back); past events, 73 dates, Show older to the end; Save date while saving; invite sheet with no signal; send sheet; About you; Add someone bottom bar (its markup placed on the real page, as the fake account had no organiser page).
- Not verified: the full night editor and About you inside their real hosts (parts were mounted with the real CSS); a real device.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEgLGY7Z41c9xL5QmF
