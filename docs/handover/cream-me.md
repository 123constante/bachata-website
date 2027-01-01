# Cream Me screen (release 1) - handover

Brief: `docs/briefs/cream-me.md` on `brief/cream-me`. PR #4007. Code head: `a10dea0`.

The text between the two rules is the PR body to use. The cloud run may not have been able to set it.

---

Me, its Settings page, linked accounts, feedback and install screens in the approved cream look. Data, saves and limits are the ones used today. No new switch; undo = revert.

**Owner calls / things to know**
- `cream/cream.css` is committed byte for byte but **not imported**: its bare `html`, `body`, `p` and `*` rules would restyle the whole site once the chunk loaded. `cream/me.css` repeats its `.me` rules under `.cream-me`. Any other job importing `cream.css` has the same problem.
- CI: `check:images` (AUDIT_STRICT=1) is already red on main (25 images); the two frozen files add 2 more (`cream/Me.tsx:29`, `cream/parts.tsx:18`, no `loading=`). Not fixed: the files are frozen.
- `ember-walk.spec.ts` "me" (not in the CI gate, already red on main for other screens) now fails its contrast check: white on the approved red is 4.32:1, under 4.5.
- With `VITE_ENABLE_SEVERAL_EMAILS=true` the "another email" row is the OLD add-email flow (live behaviour kept).
- Live kept over mockup: server next-step words; several linked accounts listed; feedback and link errors use live wording; Enter sends; "no name" note; My page row when layout C is off; organiser row reads "I run events"; Android sees its install steps first.
- Mockup wording kept on the install page (live sheet said "Tap Add to Home screen (or Install app).").
- Linked accounts now come from the same RPCs with a Done button (today: code boxes that submit themselves).
- Typed email and feedback are kept in sessionStorage per profile until sent.

**Tests changed, and why** (the Me screen's markup changed; none skipped)
- Buttons replaced links, so `href` checks became "tap, then check where it lands" or were covered by the new tap tests in `posterMe.test.tsx`.
- Settings rows and Back to website moved to the Settings page: tap "Settings" first.
- Me has no "Me" title or "My profile" label in the mockup: `screenTitles` now checks Settings titles itself.
- `journeyGuards` allows the two frozen `<img>` files; `journeyConsistency` reads Me's own face when there is no photo.
- `posterMe.css`: rules keyed on the old Me test ids were removed (they restyled the cream screen).
- New `tests/client/dancerCreamParts.test.tsx` draws the frozen exports Me does not use yet (knip).

| Button | Destination | prototype/OLD |
|---|---|---|
| Main button | next missing step (existing screen), or Edit | prototype (screen not redrawn) |
| See my public page | /dancers/:id | prototype (screen not redrawn) |
| Share my page | share sheet, else copy link | prototype |
| Edit my profile | /app/me/edit | prototype (screen not redrawn) |
| Have tickets under another email? | cream link page: send, check, unlink | prototype (OLD when several-emails is on) |
| Settings | cream Settings page with Back | prototype |
| Send feedback | cream feedback page | prototype |
| Add to my phone's home screen | cream install page | prototype |
| Other settings rows | today's destinations | prototype (screens not redrawn) |
| Open account settings (hidden) | /account/settings?from=app | prototype (screen not redrawn) |

**Six situations**: signed out = AuthGuard as today (not changed, reachability spec); no signal = standard error with retry, typed text kept (posterMe.test); reload / Back (posterMe.test); second tap on Send / Unlink / feedback (posterMe.test); other roles from `meSettingsRows`; flags and loading / failed read (posterMe.test).

**Build rules**: 1 posterMe.test "locked while in flight", "unlink asks first", "keeps words typed meanwhile" (no version check: these are not record edits); 2 n/a; 3 posterMe.test failed list / failed send / offline; 4 posterMe.test shapes, dancerAppMeEdit every shape; 5 callers of `MeSettings`, `StrengthBar`, Me test ids grepped; 6 posterMe.test "across Back and reload"; 7 n/a.

**CI steps run locally**
| Check | Result |
|---|---|
| tsc --noEmit | 0 errors |
| test:unit | 49752 passed, 17 failed: contract tests (no prod network) and integrityCouldNotRun (sandbox); none touch this branch. Run before the last lint fix; the affected suites were re-run after it |
| knip, dancer-area isolation, mojibake, integrity | pass |
| lint chain | 7 links red, all 7 also red on main |
| eslint on changed Me files | 0 errors |
| check:images strict | red on main; +2 from frozen files |
| e2e (CI env) | me-edit, options, reachability, profile-dash-walk pass; photo 3 sign-up cases fail on main too |
| e2e layout-c-shell-me (layout C on) | 3 pass |
| build, perf budget | not run |

## Verified on real data
- Shapes surveyed: 479 dancer profiles (13 hidden, 169 no photo, 44 no name, longest name 26), counts only, read-only.
- Checks run: tsc, unit tests, knip, dancer-area isolation, mojibake, integrity, Playwright walk with mocked data at 390x844 and 320.
- NOT verified: real sign-in, real sends (link code, unlink, feedback), linked-account counts in prod, preview deploy, which of several-emails / layout C / gig poster are on in prod.

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: Me, hidden profile, linked accounts and unlink confirm, Settings, feedback, install; no sideways spill; Me boxes compared with the spec case
- Not verified: real phone, the code-entry step in a browser, native share sheet, CI job results, preview URL (posted on the PR by Vercel)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAtW9LsGudMn1WoWjG

---

## Next steps
1. Set the PR body above if it is still the bot stub.
2. Check CI and the preview on #4007.
3. Owner: the frozen-file `loading=` gap, the 4.32:1 red, and `cream.css` global rules.
