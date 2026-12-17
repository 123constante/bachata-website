# P491 W5a: setup card on organiser set-up and team invite

Size: 5 files 250 lines
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc
Build from: `docs/design/setup-profile/SPEC.md`: screens "Organiser set-up" and "Team invite" (text verbatim).
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w5a.md`.

## Card
Extend `src/modules/setup-profile/SetupPromptCard.tsx` with optional kicker and title props (defaults = today's
text). Button text and `finishProfileHref(current path + search)` stay, so people come back to where they were.

## Where (only the "account has no dancer profile" state)
1. `src/modules/organiser/home/onboarding/OrganiserSheet.tsx`, the `no_row` gate branch: card
   ("First things first" / "Your dancer profile, then your organiser page") replaces NO_PROFILE_TEXT and the
   WhatsApp link. Keep the way out the sheet already has.
2. `src/modules/organiser/p3/onboarding/PersonFlow.tsx`, `NoDancerBody` / `NoDancerFoot` (both callers): same
   card in the body; the foot becomes "Back to the calendar" (link to `/`). Back arrow and Escape unchanged.
3. `src/modules/admin-organisers/join/JoinPage.tsx`, `no_profile` step (`NoProfileScreen`): stamp "Team invite",
   heading "You're nearly on the team" (use &rsquo;), card "One step left" / "Set up your profile, then join",
   "Back to the calendar". The invite token must survive: the return path is the current `/invite/<token>` URL.
   Check `/finish-profile` accepts that return path; if it does not, say so and fix in the smallest way.
Drop strings and imports that become unused. No other state changes.

## Tests
Update the existing tests (`noDancer.matrix.test.tsx`, OrganiserSheet and join tests): each of the three shows
the card with the right href and a way out. Run organiser, admin-organisers and setup-profile tests,
journeyGuards, `npx tsc`, `npx knip`.

Handover: `docs/handover/p491-w5a.md`, 15 lines max, with "Not verified".
