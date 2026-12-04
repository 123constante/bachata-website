# INVENTORY: contact box, FinishYourPage.tsx (teacher finish, N1)

Fields / states / options (file:line on this branch):
1. WhatsApp found-number block, shown when a stored number exists and no choice made: FinishYourPage.tsx:134 (found), "Yes, use it" :137, "Use a different one" :141.
2. WhatsApp text input (after different / no stored number): :144; typed sets choice 'typed'.
3. NEW: "This number is on your public page now." line + "Hide it" tap: :138-140 (found block), :147-149 (input block).
4. Show-publicly checkbox: :153; checked reads public while a stored public number is unreplaced (`livePublic`), disabled only when no public number and blocker set.
5. Blocker reason text: :156 (hidden while a public number is live).
6. Hide surname checkbox: :158 (unchanged).
7. States: choice none/confirmed/typed, askedDifferent, showContact, hideTapped (new), saving, err (kept on error: all state is local and never reset on failure).
8. Save: buildAboutDelta (finishModel.ts) via saveWizardDancer (save_my_dancer_profile_v2 wrapper); `unpublish` (hideTapped, or different + empty box) sends show_whatsapp_publicly:false only when the stored number is public and unreplaced.

GAPs: no component-level (DOM) test exists for this screen; covered by model tests only. Not browser-walked here.

Coverage: 8 of 8 listed items handled; 3 new model tests.
