# Who still needs what, v3: must-answer questions, then "Not now"

Brief: `docs/briefs/who-needs-what-screens-v3.md` on `brief/who-needs-what-screens-v3`. Branch `claude/who-needs-what-screens`, PR #3652.
Last code commit: 57cb7e3. tsc run on 57cb7e3: 0 errors in branch files.

## Done
Everything in the brief except the open points below. The rules are in `src/modules/setup-profile/`: `useMoreQuestions.ts` (who is
asked, and when), `moreQuestionData.ts` (words and what each question saves), `MoreQuestionsFlow.tsx` (the flow).

## Six situations
- Signed out: covered by the existing sign-in guard; not re-tested this round.
- No signal: the typed answer stays and Continue retries (tested, and walked in a browser).
- Reload or Back: each answer is saved on Continue, so only what is missing is asked again; Back shows the saved pick (tested).
- Second save: two taps send one save, an unchanged answer is not sent again (tested).
- Account type: WhatsApp is asked only when the server lists it; if it stops applying, the person carries on (tested).
- Not loaded: a failed or slow read lets the person carry on; the raffle page shows Retry (existing tests).

## Saves: what can go wrong
Tested here: empty box, app and server disagreeing, unsafe typed link. "Half the fields save" cannot happen in this flow: one question per
save, each on its own. Upload fails and unsafe return address rest on existing tests; none were added.

## Open
1. PR #3652's description still has the older text: `gh api` is not allowed for this worker and `gh pr` is refused. Paste the body below.
2. After CLAIMING a page, and in the older new-page screens, nothing asks the must-answer questions yet. Only the new organiser setup does.
3. Admin side: the counter's allowlist (q_* steps, shown, skipped) is not live. `my_profile_finish_save_v2` drops an empty
   `partner_years_max`, so "Any" cannot clear an older range.
4. Not walked in a browser: the pages around the flow. CI and the preview were not seen.
5. No separate /code-review was run. Git ignored the repository's hooks (not executable in this checkout).

## PR body

A dancer now answers nationality, start year and "looking for a partner?" (teachers, DJs and organisers also WhatsApp) before setup ends. Eleven other questions can each be skipped with "Not now".

- **Must answer, no "Not now":** photo, first name, city, lead/follow, nationality, start year, partner, and WhatsApp when it applies. Only what is missing is asked.
- **Can skip, right after sign-up only:** languages, styles, bio, Instagram, surname, phone, display name, songs, achievements, Facebook, website. "Not now" saves nothing and is remembered on that device.
- **Where:** `/finish-profile`, "Set up my profile", and dancer-app onboarding in all three looks. One shared question flow.
- **Organisers:** nothing extra is asked on the way to making or claiming a page. In the new organiser setup, the must-answer questions come when leaving the "You're live" screen.
- **"I'm going":** the tap is now remembered whenever the profile is unfinished, not only when just the photo is missing.
- **Partner "No"** in the dancer app is now always sent, so the person no longer stays unfinished.
- **Links:** a Facebook name is saved as a facebook.com link; an unsafe website or Facebook value is refused before saving.
- **Counting:** each screen sends shown, ok or skipped. The live database refuses these new names until the separate admin change ships; the app ignores the refusal.
- **Raffle winner:** required details are unchanged. The partner question after the lock is not asked again once answered.

**Not as briefed, or worth knowing**
- "Right after sign-up" means the account is under 24 hours old, or "Set up my profile" has just made the profile.
- Back on the first question still leaves. The person is not told they are finished, and no gate changed.
- After claiming a page, or using the older new-page screens, nothing asks the must-answer questions until the person's next visit to a setup page.
- The counting covers this question flow only, not the raffle winner's screens or onboarding's own screens.
- The database save ignores an empty "to" year. "5+" over an older range is handled when the server refuses it, but "Any" over an older range keeps the old range (one profile today has an unanswered partner question with an older range).
- Two files outside the brief's list changed: `RsvpBlock.tsx` (remember the tap) and `OnboardingFlow.tsx` (ask after the page is live).

**Tests changed, and why:** the old tests pinned "three questions, all skippable", which this replaces. The funnel contract count went from 24 to 39 steps. The raffle partner test now says in its data that the question is unanswered.

Undo: revert this PR.

## Verified on real data
- Shapes surveyed: read-only on production, counts only, profiles grouped by partner answer, partner years, WhatsApp applies/has one, and number of must-answers missing. Read on production: the bodies of `my_profile_finish_save_v2`, `my_profile_missing_v2`, `profile_missing_v2`, `save_my_dancer_profile_v2`; the new keys are already live there.
- Checks run: tsc 0 errors, knip, dancer-area isolation, mojibake. The full unit run had 18 failures in 6 files: one was a real bug in this change, fixed after it (that file and the other "going" tests then passed). The other 17 are in the 5 files that earlier handovers recorded as failing on main too (4 need the live database, 1 fails in this sandbox); the full run was not repeated after the one-line fix.
- NOT verified: no save was made against the production database. CI and the preview were not seen from this session.
## Phone QA
- Sizes checked: 390x844 and 320x568, nothing spills sideways and Continue stays on screen on all 15 question screens.
- Walked: the whole question flow with a faked save: a failed save and retry, Back, Not now, a half-typed song, partner Yes with its extra choices, an unsafe link refused.
- Not verified: the pages around the flow (`/finish-profile`, onboarding, the organiser live screen, the event page) were tested by unit tests only this round, not in a browser; not tried on a real phone or signed in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCnhCd6PiUUeF7H1jC
