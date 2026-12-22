# INVENTORY: organiser save paths that lost work (P536, P531)

Brief: `docs/briefs/BRIEF-organiser-lost-save.md` (branch `brief/organiser-lost-save`, sha de63fe4). Read from the
Website code on `origin/main` 5056c70. Paths under `src/modules/organiser/p3/`.

## A. Details screen (`/events/:id/details`, "Change the place") -- what is saved and how it survives the gate

Every field is one key of `DetailsDraft` (`data/details.ts`), saved by ONE plan (`detailsPlan`) through
`useSaveRun` (`screens/EditTray.tsx:115`). The gate refusal keeps the WHOLE draft, so every field shares one path.

| # | Field / state | Where on screen | Kept by | Restored by |
|---|---|---|---|---|
| 1 | name | `screens/DetailsScreen.tsx:123` | `keepDraft` `DetailsScreen.tsx:76` (plain save), `:211` (scope sheet `onGated`) | `useKeptEdit` `EditTray.tsx:95` |
| 2 | description | `DetailsScreen.tsx:128` | same | same |
| 3 | cover | `DetailsScreen.tsx:133` | same | same |
| 4 | gallery | `DetailsScreen.tsx:145` (PicturesSheet) | same | same |
| 5 | ticket | `DetailsScreen.tsx:157` | same | same |
| 6 | music | `DetailsScreen.tsx:164` | same | same |
| 7 | venueId (+ its city, looked up again: `useVenueCity` `DetailsScreen.tsx:57`) | `DetailsScreen.tsx:171-178`, picker `:216` | same | same |
| 8 | instagram | `DetailsScreen.tsx:187` | same | same |
| 9 | videos | `DetailsScreen.tsx:191` | same | same |
| 10 | chat (series.set_group_chat) | `DetailsScreen.tsx:196` | same | same |
| 11 | Edit night (`/edit`, R4): name + venueId | `r4/R4EditNight.tsx:47-72`, `:165` | same `keepDraft` | restored on `/details` (not `/edit`) via R4Night |

States after a refused Save:

| State | What happens | Result |
|---|---|---|
| Gate closed ("Not now") | sheet over the screen, draft stays in React state (`useEditForm`) | pick kept (tested) |
| Gate completed, back via EventPage (`/events/:id/all`) | `screens/EventPage.tsx:290-297` forwards a kept details/prices edit to its screen | pick kept |
| Gate completed, back via R4Night (`/events/:id`, flag off) | `r4/R4Night.tsx:60-65` forwards | pick kept |
| **Gate completed, back via v2 editor page (`/events/:id`, `organiserEditorV2`, weekly / one-off)** | `v2/EditorGate.tsx` rendered EditorV2, which never read the kept edit | **GAP, the P536 loss: fixed** |
| Refusal that is not onboarding | `gatedCopy` -> `commandErrorMessage` (`onboarding/gate.ts:68`), error line, nothing kept | unchanged (tested) |

### Root cause of P536
The checklist's "Back to your event" (`onboarding/OnboardingFlow.tsx:153`) lands on the EVENT page with
`KEPT_BACK_STATE`; only the event page passes a kept Details / Prices edit on to its screen. EventPage and R4Night
do; the v2 editor's event page (`R4EditorGate` -> `EditorV2`, every weekly and one-off event with the flag on) did
not, so Details was never opened with the kept draft and showed the stored venue. Prices had the same loss.

Fix: `useKeptForward` / `KeptForward` in `onboarding/gate.ts` (the same forward EventPage and R4Night run), mounted
by `v2/EditorGate.tsx` in front of the v2 editor.

### Other GAPs found, NOT fixed (outside the brief)
- G1: a kept Repeat edit back on the v2 event page is dropped (R4Night does the same); RepeatSheetV2 has no
  kept-draft reader.
- G2: `/edit` (R4EditNight) gate Continue: `leavesForGate` (`onboarding/keptDraft.ts:153`) only knows
  `/details|/prices`, so leaving `/edit` asks "Leave without saving?"; the kept edit then reopens on `/details`.
- G3 (shared cause, named for the PR): the forward exists three times (EventPage, R4Night, now gate.ts).
  EventPage / R4Night could call `useKeptForward`; not done (files outside the brief).

## B. Event-page Resend (`v2/ClassInvites.tsx`)

| # | Case | Before (main) | After |
|---|---|---|---|
| 1 | Resend online, reply | link shown | same |
| 2 | Resend offline | mutation parked by react-query (no `networkMode`), "Sending" until reconnect, then rotates the link silently | sent at once (`networkMode: 'always'`, `ClassInvites.tsx:180`), fails, NO_REPLY_COPY, button enabled |
| 3 | No reply in 20 s | waits forever | `withTimeout(call, SAVE_TIMEOUT_MS)` (`ClassInvites.tsx:190`), NO_REPLY_COPY, button enabled |
| 4 | Late reply after the time limit | n/a | the late link is shown if no newer tap started (the server already rotated it) |
| 5 | Closed invite | CLOSED_COPY, list re-read | same (`resendFailure`, existing test) |
| 6 | Signed out | SESSION_ENDED | same |
| 7 | Error reporting | MutationCache report (App.tsx) | same: still a useMutation, so still reported once |

Coverage: section A 11 field rows + 5 state rows, section B 7 rows = 23 rows; GAPs: 1 fixed (P536), 1 fixed (P531), 3 open (G1-G3).
