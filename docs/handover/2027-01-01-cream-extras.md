# Cream extras: handover (ticket dt_30ca77e213b5)

Branch `claude/cream-extras`. Built and pushed. **No PR is open:** `gh pr create` is refused in this sandbox (GraphQL is blocked) and the ticket forbids `gh api`.

Left to do:
1. Open the PR with the body below (both body checks pass on it).
2. Settle the two red avatar tests and the knip job (first section of the body).
3. Add the preview URL.

tsc run on the final code: 0 errors in branch files.

---

"You're in" now comes after the must-answer questions and before the eleven that can be skipped. Both are in the cream look from `claude/dancers-cream-draw`.

**Live You're-in screen:** `src/modules/setup-profile/YoureIn.tsx`, shown by `OnboardingV3` (`/app/welcome`) and `FinishProfile`. Neither page was edited: `MoreQuestionsFlow` shows the screen between the two groups, and `YoureIn` at the end carries out what was pressed instead of showing twice. The timed `onboarding/neon/YoureIn` is the old flow and is untouched.

## Owner decision needed: two tests and the knip job are red
`journeyGuards.test.tsx` ("the journey draws avatars only through PersonAvatar") rejects the frozen `parts.tsx` and `Signup.tsx`, because they draw their own photo and first-letter disc. The brief says never to edit those files, and the guard may not be loosened to get green. Pick one:
1. Add both files to `IMG_ALLOWED` and exempt the `Face` initial, since the drawing is approved. Recommended: the screen stays exactly as drawn.
2. Change `Face` in the drawing to use `PersonAvatar`.

The job `cream-signup` copies the same files and meets the same two reds.

**The knip job is red too:** 13 exports of the frozen `Signup.tsx` are unused until `cream-signup` wires them. Listing them in `scripts/knip-baseline.json` turns the dancer-area isolation check red instead, so the list is unchanged. Merge `cream-signup` first, or allow that file.

## Please look at
- **`Signup.tsx` is not byte for byte.** Two raw middle dots on one line are now `\u00b7`. `dancerAppReviewFixes` S8 bans raw ones in this folder. It draws the same. The job `cream-signup` needs the same edit or the two will conflict. `parts.tsx` and `cream.css` are identical to the draw branch.
- **`cream.css` restyles `html`, `body` and every `p`.** Only its `.dc` rules are put on the page (`CreamPage.tsx`).
- **Over the brief's size:** it asked for 6 files and 700 lines. The extra files are the copied cream files and tests that held the old order.

## Live behaviour kept where the drawing differs
- "Skip the rest" stays, as a quiet link under Skip and Next. It moves those two buttons up 44px.
- "Not now" remembers the questions as skipped on this device, as "Skip the rest" does, so the next sign-in does not ask them.
- "You're in" shows only at the end of a sign-up. A member who opens missing questions from a button goes straight to them, as today.
- When the way out is neither Home nor an event, or the person already teaches, DJs or organises, it says "Not now, carry on". The teach link is then hidden for people with such a role.
- With nothing left to skip (for example an invite), the one button keeps its live words, such as "Next: join the team".
- Styles are the real list, without groups. An empty styles answer uses Skip; Next is off.

## Six situations
| Situation | Result |
|---|---|
| Signed out | n/a here: the pages' own guards are unchanged |
| No signal | answer stays, "Try again" and Skip |
| Reload or Back | Back goes one question. Unsaved ticks and text survive a reload in the same tab |
| Second save | everything on the screen is locked while saving, one save is sent |
| Account type | only the way out on "You're in" differs |
| Off or not loaded | flags unchanged; a list that fails says so with Try again and Skip |

## Build rules
1. Busy lock `busy` ref plus a disabled fieldset: "all locked while saving, and one save is sent".
2. n/a, nothing is merged, deleted or moved.
3. "the language list does not load", "a failed save (...) keeps the answer", "own row loading / failed".
4. "all 183 languages", "own row ...: no dangling dot", "a photo that does not open".
5. Callers checked: `FinishProfile`, `OnboardingV3`, `MoreBeforeLeaving`, `TeacherDancerJourney`. The last uses only list and text questions, which are unchanged.
6. "survives a failed save and a reload", "a reload after Add more", "a song typed but not added".
7. n/a, no guard changed.

**Tests changed because the approved order or words changed:** extras now follow "You're in"; Continue is Next on extras; "Follower · London" replaces "London · Follower"; "Bachata Community" replaces "bachata scene".

## Verified on real data
- Shapes surveyed: read-only counts on production, 479 dancer profiles: 87 no first name (longest 26 letters), 77 no city, 184 no role, 169 no photo, 335 no languages (most 7), 396 no bio (longest 648), 395 no Instagram. Roles stored: Follower, Leader, Lead and Follow, empty.
- Checks run: see the table below.
- NOT verified: a real signed-in account; songs and achievements counts; the Vercel preview.

## Phone QA
- Sizes checked: 390x844 and 320x568, no sideways spill on any screen.
- Walked: real app with a faked server: You're in, Add more, all eleven questions, failed save, Try again, reload, Back, Skip to Home. Languages screen against its spec case: 202 elements, same text and colours, boxes within 2.2px except the 44px above.
- Not verified: a real phone; You're in has no spec case, so it was checked by eye only; country flags (blocked host here).

## Checks
| Job | Result |
|---|---|
| unit-tests | full suite in 4 shards, 49,761 passed. 2 red from this PR (owner decision above). 17 red also on main in this sandbox: live database contracts and `integrityCouldNotRun` |
| knip | **red from this PR**, see the top |
| dancer-area-isolation, mojibake, integrity, legacy tables and RPCs, tsc | pass |
| build, chunk-cycles | pass |
| lint:architecture, rpc-typing, wallclock-brand, lazy-route-css, bundle-budget, first-load-requests | red here with the same output on main |
| check:images (strict) | red on main (25), 26 here: two in the frozen files, one removed |
| short join e2e, 390 and 320 | pass |
| doc-weight, lighthouse, phone-qa, build-smoke, preview jobs | not run here |

Undo: revert this PR. No migration, no new switch.

| Button | Destination | Prototype/OLD |
|---|---|---|
| Add more | first skippable question | prototype |
| Not now, go to Home / back to the event | Home / the event | prototype |
| Do you teach, DJ or run events? | Your areas | prototype |
| Back | one question back, then You're in | prototype |
| Skip, Next, Try again | next question | prototype |
| + Add, a row's cross | adds, removes | prototype |
| Skip the rest | ends the questions | prototype style, kept from live |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCEfs8vmrcvKMSJJ4B
