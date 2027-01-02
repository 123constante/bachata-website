# BRIEF: Tonight join pop-up, make the "we'll tell you" words true

Brief-version: 2
Size: 14 files, 120 lines
Branch: claude/tonight-onebox-draw
Fix-of: #4044

Owner decision 2027-01-02. Repo: 123constante/bachata-website. One PR (#4044), already open. Merge `origin/main` into the branch first.

Never run `gh api`. Read this brief with `git fetch origin brief/tonight-popup && git show FETCH_HEAD:docs/briefs/BRIEF-tonight-popup-words.md`.

## Why

No email or message is sent when a party chat opens (`party_chat_on_open` posts none). The only notice is the in-site bell ("Party chat is open", `DancerBell.tsx`). The bell is in the dancer app and dashboards, NOT on the Tonight page.

## Change the words (words only, no layout, logic or database change)

Tonight page:
- `src/components/tonight/JoinBox.tsx`: "We'll tell you when it opens." becomes "When the chat opens, it shows in the bell in your dancer app."
- `src/components/tonight/MeetRounds.tsx`: "We'll tell you. Then sort the plan there." becomes "When the chat opens, it shows in the bell in your dancer app. Then sort the plan there."
- `src/modules/dancer-app/screens/meetup/meetHosts.tsx` (about line 181): "We will tell you when the chat opens." Find which pages show this line. On Tonight use the Tonight sentence above; inside the app use the app sentence below.

Inside the app (`src/modules/dancer-app/screens/nights/`):
- `PartyPosterCard.tsx`, `PartyQuietRow.tsx`: "We'll tell you when it opens." becomes "Check the bell here. It shows when the chat opens."
- `PartyWeekPicker.tsx` (about line 354): "We'll tell you when the chat opens." becomes "Check the bell here. It shows when the chat opens."
- `PartyWeekPicker.tsx` (about line 429): "The chat opens when 5 dancers have joined. We'll tell you when it does." becomes "The chat opens when 5 dancers have joined. Check the bell here to see when it does."

Then search `src` and `app` for any other "tell you" / "let you know" promise about a party chat opening and treat it the same way. Keep HTML entities for apostrophes. Same words in the `prototype/tonight-onebox/` copies that still exist.

## Six situations
- Signed out: unchanged, words only; signed-out people have not joined, so the sentence does not show.
- No signal: unchanged, words only.
- Reload or Back: unchanged, words only.
- Second save: unchanged, words only; no save is added or changed.
- Account type: unchanged, words only; confirm each place shows only to a joined dancer, who has a dancer app bell.
- Off or not loaded: unchanged, words only.

## What main lacks
- changes: truthful words about the chat opening -- grep: shows in the bell in your dancer app

## Files
src/components/tonight/JoinBox.tsx
src/components/tonight/MeetRounds.tsx
src/modules/dancer-app/screens/meetup/meetHosts.tsx
src/modules/dancer-app/screens/nights/PartyPosterCard.tsx
src/modules/dancer-app/screens/nights/PartyQuietRow.tsx
src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
src/modules/dancer-app/screens/nights/__tests__/partyPosterCard.test.tsx
src/modules/dancer-app/screens/nights/__tests__/partyPosterWire.test.tsx
src/modules/dancer-app/screens/nights/__tests__/partyQuietRow.test.tsx
src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx
prototype/tonight-onebox/JoinBox.tsx
docs/handover/tonight-popup.md

## Check and report

- Update the tests that expect the old words, and run them.
- Longer sentences: check at 390 and 320 wide that nothing spills or is clipped (pop-up, join card, poster card, quiet row, week picker).
- The draw-PR `gate` check failed on head e48ed0a1a. Read why from the run log (`gh run view`, not `gh api`) and fix it if it is code. If it is only the PR body, say so.
- Update `docs/handover/tonight-popup.md`, including the PR body text, with the new words.
- Last commit message ends with `[worker-done <ticket>]`.
