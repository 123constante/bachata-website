# INVENTORY organiser S2.10 (review 2977-r1 G1)

File: `src/modules/organiser/p3/new/useCreateSave.ts`. Switch `organiserDraftV2` stays OFF.

| # | Item | Where | Test |
|---|------|-------|------|
| 1 | G1a: the early create adds its payload keys to `createSentKeys` before the send | `earlyCreate` | P1 (Save, create refused, row found, Try again sends `default_description: null`) |
| 2 | G1b: the early create's lost-reply branch keeps the union of `earlyKeys` and `createSentKeys`, never replaces | `earlyCreate` `sentFields(false)` | P2 (name changed, second early create refused, row found, Save sends `default_description: null`) |
| 3 | N1: a hide during a send already going starts the gap only if a send it queued really went (waits for all queued sends) | `onHide` | N1 test |
| 4 | N2: a hide inside the gap while the gap's flush still runs is queued, and goes if that flush gives the gap back | `onHide` | N2 test |

Coverage: covered 4 of 4.
