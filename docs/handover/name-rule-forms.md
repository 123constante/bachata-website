# Handover: name rule on the other name screens

- Branch: `claude/name-rule-forms`. Code head: 8c69024 (this file is the only later commit).
- PR: #3827, opened by the bot from the push. Its description could not be edited from this session (`gh pr` is refused, the routine forbids `gh api`): paste the body below.
- tsc run on 8c69024: 0 errors in branch files.
- Done: everything in the brief's "What to build".
- Left: the two decisions in the PR body, the preview check, and the held merge with admin PR 3797.
- Next step: paste the body, add the three allow-list entries, watch CI.

## Tap table
| Button | Destination |
|---|---|
| Save and show me on the class (class join) | short name: stays, red line under the box; good name: saves, "You're on the class" |
| Save and open my teacher area | short name: stays, red line; good name: saves, teacher area |
| Save (profile editor) | off while the name is short; good name: saves |
| Save, Save and finish later (claim About you) | short name: stays, red line; good name: saves, then done screen or organiser home |
| Continue (admin join) | short name: stays, red line; good name: saves, next step |
| Make link (admin invite) | off while the name is short; blank or good name: makes the link |
| Continue (organiser add person) | short name: stays, reason above the button; good name: saves, photo step |

# PR body

## Summary
- The seven other screens that save a first name now use the one rule (3+ letters, at most 40 characters, `src/modules/dancer-app/firstNameRule.ts`): class join, teacher check, profile editor, claim "About you", admin join, admin invite link, organiser add person.
- No new look. A short name is not saved, the message comes from the rule file, and the typed name stays in the box.
- A short name already stored does not block other fields where the name is not being changed (profile editor, claim).
- **Merge is held**: it goes in together with admin PR 3797.

## Needs a decision
- **`dancer-area-isolation` is red.** `scripts/dancer-area-isolation-allowlist.json` was off limits. It needs three entries, each with a seam note: `src/modules/admin-organisers/senderModel.ts`, `src/modules/admin-organisers/__tests__/senderModel.test.ts`, `src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx`.
- **Admin invite link, one awkward case.** Type an email and a short name, then clear the email: the name box greys out but still holds the short name, so "Make link" stays off. Typing an email again lets you fix it. The fix is in `AdminOrganisersPage.tsx` (use an empty first name while there is no email), which is not in the brief's file list.

## Notes
- Teacher check now reads the stored name, so a short one shows in the box with the reason. The read never replaces typed text.
- Organiser add person: a stored short name must be fixed on the name step before Continue; the photo step opened from Review does not ask for it.
- One file beyond the brief's list: `senderModel.test.ts`. Its 101-character case expected the old "up to 100 letters" sentence; it now expects the 40-character one.
- New tests: `tests/client/firstNameScreens.test.tsx`, 31 cases. On unchanged main 30 of them fail.

## Checks per job
| Job | Result |
|---|---|
| typecheck (`tsc`) | 0 errors |
| unit, full run | 45,554 passed, 18 failed. 12 need the live database and 5 are in `integrityCouldNotRun` (the same 17 were reported on #3822). The other was caused by a temporary walk file, since removed; rerun passes |
| knip, mojibake, integrity, hook lint | pass |
| legacy-tables, legacy-program-rpcs, image-widths, artifact-policy, p3-specs, entry-point, going-legacy-rpcs | pass |
| onboarding-write-doors, p3-refusal-reasons, lint:architecture, check:images (strict), rpc-typing, wallclock-brand | red here and on main; no finding names a file of this PR |
| dancer-area-isolation | red, three files (above) |
| e2e | `me-edit` and `walk-p3-w4b2-person`: 28 passed. The rest was not run |
| perf-budget, build | not run |

## Verified on real data
- Shapes surveyed: production, read-only counts of 423 dancer profiles: 84 with no first name, 6 with fewer than 3 letters, 0 over 40 characters, 10 with stray spaces. Also read the live `save_my_about_you_v1` and `admin_issue_organiser_invite_v1`: a blank name keeps the stored one.
- Checks run: every screen refusing "Jo", "J.R." and 41 characters; good names tidied; stored short name; failed save; see the table above.
- NOT verified: a real signed-in save against production; behaviour with the admin PR 3797 database rule in place; the deployed preview.
## Phone QA
- Sizes checked: 390x844 and 320x640 (nothing spills sideways)
- Walked: class join, teacher check with a stored "Jo", profile editor, claim About you, admin join and organiser add person, each refusing a 2-letter name with faked server answers
- Not verified: a real phone and its keyboard; the admin invite link form in a browser (tests only)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAdHbne7p1MvCvUxa6
