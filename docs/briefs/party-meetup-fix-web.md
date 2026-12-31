# Brief: party meet-up screens, close the 6 drawn differences
Brief-version: 2
Branch: claude/party-meetup-draw
Lane: normal. Repo 123constante/bachata-website. Continue PR #3966 (head 1567e3454). One push.
Size: 8 files, 180 lines
Design: docs/design/party-meetup-spec/mockup/ on this branch (the mockup is the spec; frozen)

Never run `gh api` (it hangs on a permission prompt). Read this brief with git fetch + git show.

## Goal
The live screens match the mockup in all 32 cases: the 6 listed as "differs" in docs/design/party-meetup-spec/INVENTORY.md must now match, using new server fields.

## What main lacks
- extends: meet-up screens lack plan post id, unsure faces and removed party name -- grep: plan_message_id

## Files
- src/modules/dancer-app/screens/meetup/meetTypes.ts
- src/modules/dancer-app/screens/meetup/meetHosts.tsx
- src/modules/dancer-app/screens/meetup/MeetCard.tsx
- src/modules/dancer-app/screens/meetup/MeetWhere.tsx
- src/modules/dancer-app/screens/meetup/WhichParty.tsx
- src/modules/dancer-app/screens/meetup/meetCard.css
- src/modules/dancer-app/screens/meetup/__tests__/ (tests for the above)
- docs/design/party-meetup-spec/INVENTORY.md

## Inventory first
Before code, update docs/design/party-meetup-spec/INVENTORY.md: every case, with coverage (match / differs) at 390x844.

## What to build
The server (admin PR, built in parallel) adds these fields to get_party_meetup_v1. All are optional: an old reply without them must render as today.
1. `unsure: {count, faces}`: faces on the "Not sure yet" row (cases wp-one, wp-many).
2. `my_party_name: string | null`: the removed party's name instead of "Your party" (wp-hidden).
3. `wheres[].plan_message_id: string | null`: an app chat post. PLAN SET is drawn under THAT post (where the mockup puts it, among newer messages), not under the "Where?" post; its plain text is not shown twice. Without the field, keep today's place (p-one, p-many, p-closed).
4. Faces can now be up to 8 when sharp; check MeetCard shows them as drawn (SHARP_MAX = 8).
5. meetHosts.tsx around lines 103 and 131: typing "Meet at the party" as your own idea records a party pick with no party. When the text matches the party option and it is not on yet, only open "Which party?" and call nothing.

## Do NOT touch
workflows (.github/**), .env*, any file not listed under Files, files under mockup/.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: no faces, counts only, as today.
- No signal: card keeps the last read, typed text kept, as today.
- Reload or Back: same card from the server; no false "party no longer listed" after typing "Meet at the party".
- Second save: unchanged, saves run one at a time.
- Account type: not joined sees no faces or own ideas, as today.
- Off or not loaded: reply without the new fields renders as today.

## Done when
One push; INVENTORY.md says 32 of 32 match or names each that cannot and why; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
