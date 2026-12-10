# Delete the dead AfterPartyBox (Website)

Size: 13 files, 330 lines (almost all deleted; over the cap on purpose, dispatch with --size-ok)

Why: the ticket "back door" join/box RPCs (join_party_from_ticket_v1, get_party_box_v1) are being dropped in the DB (admin#3167). AfterPartyBox is the only caller. It is already unmounted whenever VITE_ENABLE_PARTY_WEEK is on (it is on in prod), so deleting it changes nothing users see. Owner decision 2026-12-10: delete only, NO new join prompt, never reintroduce a partyOn=false path.

Branch off origin/main. Verify each file path on origin/main first (a local checkout may be stale).

## Delete
- src/modules/dancer-app/screens/home/poster/AfterPartyBox.tsx
- src/modules/dancer-app/screens/home/poster/afterPartyBox.css
- src/modules/dancer-app/screens/home/poster/__tests__/afterPartyBox.test.tsx

## Edit
- PosterHome.tsx: remove the import (line ~13); the ternary at lines ~121-129 becomes the PartyWeekPicker branch only (no AfterPartyBox else-branch).
- PosterHomePlain.tsx: remove the import (~21) and the AfterPartyBox render (~101-103); keep the rest of that block unchanged.
- __tests__/PosterHome.test.tsx and __tests__/PosterHomePlain.test.tsx: remove the vi.mock('../AfterPartyBox') line and any assertion about the box.
- screens/__tests__/dancerRateHome.test.tsx: remove the vi.mock('../home/poster/AfterPartyBox') line.
- src/lib/featureFlags.ts: remove the partyBox flag (comment + line ~372-373) and any type entry for it.
- scripts/dancer-area-isolation-allowlist.json: remove entries that exist only for AfterPartyBox / PARTY_BOX. Check why the myTicketsModel.ts and orderQr.test.tsx entries exist before touching them.
- docs/handover/party-box-home.md: add one line at the top: "Removed 2026-12-10 (ticket back door dropped)."

## Check
- git grep -n "AfterPartyBox\|PARTY_BOX\|partyBox\|get_party_box_v1\|join_party_from_ticket_v1" returns only the handover doc line.
- No other behaviour change. Over the 5-file cap on purpose (mostly deletions).
- Open a DRAFT PR, stop after the push and report. Never merge.
