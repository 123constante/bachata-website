# Handover: name rule, one first-name field

- Branch: `claude/name-rule-field`. Code head: 09df990 (this file is the only later commit).
- PR: not opened: `gh pr create` is refused in this session (GraphQL blocked) and the routine forbids `gh api`. Use the PR body below.
- tsc run on 09df990: 0 errors in branch files.
- Done: everything in the brief's "What to build".
- Left: the decisions listed in the PR body, then the preview check.
- Next step: open the PR with the body below, decide on the two test files in the dancer-area allow-list, watch CI.

## Tap table
| Button | Destination | Prototype/OLD |
|---|---|---|
| Continue (sign-up name step), good name | city question | prototype |
| Continue or Go, short name | stays, red line by the box | prototype |
| Try again (after a failed save) | saves again | prototype |
| Message us on WhatsApp (sign-up, failed save) | WhatsApp | OLD |
| Back arrow (sign-up) | previous question | OLD |
| Save my name / Next / Finish (one-question page) | saves, then next question or the page they came from | prototype |
| Save (plain form) | saves, then back, or says what is left | OLD button, prototype field |
| Skip for now, Not now | the page they came from | OLD |
| Account settings | /account/settings | OLD |

# PR body

## Summary
- First names now need 3 letters (any language) and at most 40 characters. One rule (`firstNameRule.ts`) and one field (`FirstNameField.tsx`), taken from the approved drawing `claude/name-rule-draw` at 2c9503777.
- The sign-up name step, the one-question-per-screen fallback and the plain Finish your profile form use the drawn field. `/auth`, the older name cards and the teacher name question use the same rule in their own look.
- A stored short name counts as missing in `profileCompletion.ts`, stays in the box, and the screen says why it is asked again. What was typed is kept after a failed save.

## Differences from the brief and the drawing
- `nameStep.css` lives in `src/modules/dancer-app/`, not beside Dancer4Flow: the dancer-area check refuses a new file in the organiser folder.
- The few rules from the drawing's `posterName.css` are at the end of `firstNameField.css`.
- "Save my name" shows only when the name is the single question. The drawn swap would also have put it on a photo-only step.
- The "Names now need 3 letters" words show for a short saved name only, not for one over 40 characters.
- Finish your profile keeps the line saying why a person was sent there; the drawing left it out.
- The teacher question takes a full name, so the rule reads the part that is saved as the first name.

## Needs a decision
- **`dancer-area-isolation` is red.** `Dancer4Flow.test.tsx` and `dancer4Model.test.ts` had to change (new title, "x" is no longer a valid name) and are not in `scripts/dancer-area-isolation-allowlist.json`. That list is the orchestrator's and `scripts/**` was off limits.
- **The server still accepts short names.** `profile_complete_v1` only checks for non-empty, and the site trusts its "complete". The 5 accounts with a short name have everything else filled in, so they get no reminder until the server rule changes.
- **Vowel signs do not count as letters.** Some real Hindi names with two base letters are refused, and so are 2-character Chinese names. This is the drawn rule; the database helper must match any change.
- **`PosterQuestions.tsx`** (not in this brief) now applies the rule but still says "Enter your first name to continue." for a short name.
- **Teacher check and admin join** (other jobs) still accept a short name. They need the rule before the server enforces it.

## Tests changed
- `firstNameLetter.test.tsx`: rewritten for the new rule ("Jo" used to pass).
- `Dancer4Flow.test.tsx`, `dancer4Model.test.ts`, `dancer-home.spec.ts`: new title; the button looks off but answers a tap; a valid sample name.
- `onboardingPosterSteps`, `onboardingBuyerName`: the button is `aria-disabled` rather than `disabled`.
- `finishProfile.today` snapshot: one new guidance line per name case, nothing else.
- New: `teachFirstName.test.tsx`, `authFirstName.test.tsx`. Run on unchanged main, the first version of the updated tests had 77 failures. The tests added after review and `authFirstName` were not run on main.

## Checks per job
| Job | Result |
|---|---|
| unit | 17 failures in the full run, none in changed code: 12 need the live database, 5 in `integrityCouldNotRun` also fail on main here. Review fixes came after it; the affected suites were rerun, 271 passed |
| typecheck, knip, bom, mojibake, integrity script | pass |
| legacy-tables, legacy-program-rpcs, image-widths, artifact-policy, p3-specs, entry-point, going-legacy-rpcs | pass |
| onboarding-write-doors, p3-refusal-reasons, lint:architecture, check:images (strict) | red, same findings as main |
| dancer-area-isolation | red, 2 test files (above) |
| build, chunk-cycles | pass |
| bundle-budget, first-load-requests | cannot measure here, same on main |
| lazy-route-css | red on main (29); this branch adds FinishProfile.css and firstNameField.css |
| e2e dancer-home | 11 passed |
| phone keyboard spec, name rows | 16 passed, after the review fixes |

## Verified on real data
- Shapes surveyed: production, read-only counts. Accounts with a dancer profile: 228 pass the rule, 36 have no first name, 4 have 1 letter and 1 has 2 letters (all 5 complete otherwise). None is over 40 characters. 18 passing names contain a space; 3 have stray spaces.
- Checks run: rule table, every changed screen refusing a 2-letter name, stored short name kept, late read never replacing typed text, failed save, busy; see the table above.
- NOT verified: a real signed-in save against production; the rest of the e2e and phone suites; the deployed preview.
## Phone QA
- Sizes checked: 390x844 and 320x640 (nothing spills sideways)
- Walked: sign-up name step (empty, 2 letters, tapped, 42 and 40 characters, 3 letters, keyboard height, no signal, saved "D"); Finish your profile, plain and one-question (empty, tapped, no signal, saved "D"), with faked data before the review fixes
- Not verified: a real phone and its keyboard; `/auth` and the teacher question in a browser; at 320x640 with the keyboard up the button is partly covered, so the keyboard key is the way on

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiF1NVURuo8YkHLCg2k
