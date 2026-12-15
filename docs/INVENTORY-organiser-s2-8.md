# INVENTORY S2.8: last draft-sync holes (review 2975-r1 B1, B2, N1, N3)

Coverage: covered 4 of 4 (B1, B2, N1, N3). Switch `organiserDraftV2` stays OFF. No new screen, no new text.

| Item | Where (`useCreateSave.ts`) | Fix | Test (`serverDraft.last.test.tsx`) |
|---|---|---|---|
| B1 | `run` catch, create step read-back | row found after an unanswered create: `earlyLanded` true, `fieldsSent` null, `create` kept in `left` | lost create reply then Save then Try again writes the fields |
| B2 | hidden-tab effect | gap counted from `lastHideSendAt` (set only by a hidden-tab send), not `lastSendAt` | change and hide inside 10 s of the early create sends once; five hides in 10 s send once |
| N1 | `draftCity`, `run` live step | failed lookup not cached; Save with Go live and a Venue city that did not resolve stops before `live` with the existing partial card (offline wording), and Try again writes the city | lookup fails then recovers on the next send; Save with Go live and no city stops with the card |
| N3 | `syncFields` lost-reply branch | payload keys added to `earlyKeys` before `rememberEarly()` | lost reply then field emptied then next send carries the empty key |
| all | refusals | typing kept | typed input kept on every refusal |
