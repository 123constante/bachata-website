# INVENTORY S2.9: hide gap and lost create keys (review 2976-r1 F1, F2)

Coverage: covered 2 of 2 (F1, F2). Switch `organiserDraftV2` stays OFF. No new screen, no new text.

| Item | Where (`useCreateSave.ts`) | Fix | Test (`serverDraft.gap.test.tsx`) |
|---|---|---|---|
| F1 | hidden-tab effect `onHide` | the 10 s gap starts only when the flush really sent (`lastSendAt` moved during it); a hide that sent still holds back the next hide; leaving and Save still always send | create, hide with nothing new (0 sends), type "Salsa 1", hide inside 10 s sends 1; a hide that sent holds back the next |
| F2 | `run` catch, B1 read-back branch | the create step's payload keys are added to `earlyKeys`, so Try again clears a field the lost create carried and the person has since emptied | create with a description, reply lost, read-back fails; description emptied; Save (second create refused, row found, partial); Try again sends `default_description` as emptied |
