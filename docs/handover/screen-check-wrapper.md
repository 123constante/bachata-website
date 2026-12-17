# screen-check-wrapper handover [dispatch-ticket:dt_41f1b06ce1c5]

## Done
- `matchElements` (scripts/lib/screenCheckCompare.mjs): standIn. A free built wrapper with no own text and exactly ONE text-bearing descendant stands for a spec label when the wrapper's box is closer to the spec box than the descendant's; box, background and margin come from the wrapper, text and font from the descendant; both are consumed. Two or more text descendants: never.
- 6 tests added to tests/screenCheckCompare.test.ts; 4 failed on the unfixed code, now 23/23 pass.
- docs/screen-check.md: one line. scripts/screen-check.mjs unchanged (`collect()` already records the wrapper and its `ancestors`).
- `node scripts/screen-check.mjs --self-test`: ok. `npm run typecheck`: no errors.

## Verified on real data
Not applicable to data: this is a test-script change. Both case files were run in full before (main comparer) and after, specs from origin/brief/signup-poster, fake Supabase answers.

### Before (main comparer)
```
Ticket-option-3, button.dt-peek, present, absent, extra button
Ticket-option-3, div.bk "You’re booked — Example night", x, 18, 32
Ticket-option-3, div.bk "You’re booked — Example night", y, 14, 24
Ticket-option-3, div.bk "You’re booked — Example night", width, 354, 213
Ticket-option-3, div.bk "You’re booked — Example night", height, 37, 17
Ticket-option-3, div.bk "You’re booked — Example night", backgroundColor, rgb(21, 19, 17), rgba(0, 0, 0, 0)
Ticket-option-3, div.bk "You’re booked — Example night", margin, 0px 0px 8px, 0px
Ticket-option-3, button.peek "🔒 Home", x, 18, 160.5
Ticket-option-3, button.peek "🔒 Home", y, 432, 478
Ticket-option-3, button.peek "🔒 Home", width, 350, 65
Ticket-option-3, button.peek "🔒 Home", height, 110, 18
Ticket-option-3, button.peek "🔒 Home", backgroundColor, rgb(226, 218, 203), rgba(0, 0, 0, 0)
Ticket-option-3: 12 differences (3 textless layout boxes not compared)
Ticket-option-3-big: match (1 excepted) (2 textless layout boxes not compared)
Ticket-option-3-close, button.dt-peek, present, absent, extra button
Ticket-option-3-close, div.bk "You’re booked — Example night", x, 18, 32
Ticket-option-3-close, div.bk "You’re booked — Example night", y, 14, 24
Ticket-option-3-close, div.bk "You’re booked — Example night", width, 354, 213
Ticket-option-3-close, div.bk "You’re booked — Example night", height, 37, 17
Ticket-option-3-close, div.bk "You’re booked — Example night", backgroundColor, rgb(21, 19, 17), rgba(0, 0, 0, 0)
Ticket-option-3-close, div.bk "You’re booked — Example night", margin, 0px 0px 8px, 0px
Ticket-option-3-close, button.peek "🔒 Home", x, 18, 160.5
Ticket-option-3-close, button.peek "🔒 Home", y, 432, 478
Ticket-option-3-close, button.peek "🔒 Home", width, 350, 65
Ticket-option-3-close, button.peek "🔒 Home", height, 110, 18
Ticket-option-3-close, button.peek "🔒 Home", backgroundColor, rgb(226, 218, 203), rgba(0, 0, 0, 0)
Ticket-option-3-close: 12 differences (3 textless layout boxes not compared)
No-tickets: match (4 textless layout boxes not compared)
Several-tickets: match (3 textless layout boxes not compared)
Night-over: match (4 excepted) (4 textless layout boxes not compared)
Refunded: match (4 excepted) (4 textless layout boxes not compared)
Ticket-loading, p "Loading your ticket…", present, yes, missing
Ticket-loading, p.dt-state-line "Still loading. Your ticket email has the...", present, absent, extra line
Ticket-loading, h1 "Now make your dancer profile", y, 137, 156
Ticket-loading, p "Add your photo and styles so dancers and...", y, 211, 230
Ticket-loading, button.go "Start", y, 286, 305
Ticket-loading: 5 differences (4 textless layout boxes not compared)
Ticket-slow: match (4 textless layout boxes not compared)
Ticket-offline: match (2 excepted) (4 textless layout boxes not compared)
Ticket-signed-out: cannot run: never reached its screen: "Sign in with the email you bought with." not visible
Ticket-signed-out: NOT CHECKED
Home-error, a.da-tap, present, absent, extra button
Home-error, a.da-tap, present, absent, extra button
Home-error, a.da-tap, present, absent, extra button
Home-error: 3 differences (1 excepted) (3 textless layout boxes not compared)
Locked: cannot run: never reached its screen: "Too many tries. Send a new code to carry on." not visible
Locked: NOT CHECKED
Name: match (3 excepted) (2 textless layout boxes not compared)
City: match (3 excepted) (3 textless layout boxes not compared)
Photo-compulsory, span "Your face, looking at the camera", present, absent, extra line
Photo-compulsory, div.face "Your face, looking at the camera", text, Your face, looking at the camera, (none)
Photo-compulsory: 2 differences (4 excepted) (2 textless layout boxes not compared)
Crop-photo, button.relative, present, absent, extra button
Crop-photo, button.relative, present, absent, extra button
Crop-photo, div.face "Your photo", text, Your photo, (none)
Crop-photo, button.o "Choose a different photo", x, 18, 36
Crop-photo, button.o "Choose a different photo", y, 422, 441.5
Crop-photo, button.o "Choose a different photo", width, 350, 208
Crop-photo, button.o "Choose a different photo", height, 56, 21
Crop-photo, button.o "Choose a different photo", backgroundColor, rgb(255, 250, 240), rgba(0, 0, 0, 0)
Crop-photo, button.o "Choose a different photo", margin, 0px 0px 10px, 0px
Crop-photo, button.go "Next", x, 18, 175
Crop-photo, button.go "Next", y, 756, 772.5
Crop-photo, button.go "Next", width, 354, 40
Crop-photo, button.go "Next", height, 54, 21
Crop-photo, button.go "Next", backgroundColor, rgb(226, 58, 36), rgba(0, 0, 0, 0)
Crop-photo, button.go "Next", margin, 8px 0px 0px, 0px
Crop-photo: 15 differences (3 textless layout boxes not compared)
Offline, button.relative, present, absent, extra button
Offline, div.face "Your photo", text, Your photo, (none)
Offline, button.go "Use this photo", x, 18, 135
Offline, button.go "Use this photo", y, 756, 772.5
Offline, button.go "Use this photo", width, 354, 120
Offline, button.go "Use this photo", height, 54, 21
Offline, button.go "Use this photo", backgroundColor, rgb(216, 208, 193), rgba(0, 0, 0, 0)
Offline, button.go "Use this photo", margin, 8px 0px 0px, 0px
Offline: 8 differences (3 textless layout boxes not compared)
Photo-not-saved, button.relative, present, absent, extra button
Photo-not-saved, button.relative, present, absent, extra button
Photo-not-saved, div.face "Your photo", text, Your photo, (none)
Photo-not-saved, button.o "Take another", x, 18, 138.5
Photo-not-saved, button.o "Take another", y, 410, 427.5
Photo-not-saved, button.o "Take another", width, 350, 109
Photo-not-saved, button.o "Take another", height, 56, 21
Photo-not-saved, button.o "Take another", backgroundColor, rgb(255, 250, 240), rgba(0, 0, 0, 0)
Photo-not-saved, button.o "Take another", margin, 0px 0px 10px, 0px
Photo-not-saved, button.go "Try again", x, 18, 156
Photo-not-saved, button.go "Try again", y, 756, 772.5
Photo-not-saved, button.go "Try again", width, 354, 78
Photo-not-saved, button.go "Try again", height, 54, 21
Photo-not-saved, button.go "Try again", backgroundColor, rgb(226, 58, 36), rgba(0, 0, 0, 0)
Photo-not-saved, button.go "Try again", margin, 8px 0px 0px, 0px
Photo-not-saved: 15 differences (3 textless layout boxes not compared)
```
### After
```
Ticket-option-3: match (3 textless layout boxes not compared)
Ticket-option-3-big: match (1 excepted) (2 textless layout boxes not compared)
Ticket-option-3-close: match (3 textless layout boxes not compared)
No-tickets: match (4 textless layout boxes not compared)
Several-tickets: match (3 textless layout boxes not compared)
Night-over: match (4 excepted) (4 textless layout boxes not compared)
Refunded: match (4 excepted) (4 textless layout boxes not compared)
Ticket-loading, p "Loading your ticket…", present, yes, missing
Ticket-loading, p.dt-state-line "Still loading. Your ticket email has the...", present, absent, extra line
Ticket-loading, h1 "Now make your dancer profile", y, 137, 156
Ticket-loading, p "Add your photo and styles so dancers and...", y, 211, 230
Ticket-loading, button.go "Start", y, 286, 305
Ticket-loading: 5 differences (4 textless layout boxes not compared)
Ticket-slow: match (4 textless layout boxes not compared)
Ticket-offline: match (2 excepted) (4 textless layout boxes not compared)
Ticket-signed-out: cannot run: never reached its screen: "Sign in with the email you bought with." not visible
Ticket-signed-out: NOT CHECKED
Home-error, a.da-tap, present, absent, extra button
Home-error, a.da-tap, present, absent, extra button
Home-error, a.da-tap, present, absent, extra button
Home-error: 3 differences (1 excepted) (3 textless layout boxes not compared)
Locked: cannot run: never reached its screen: "Too many tries. Send a new code to carry on." not visible
Locked: NOT CHECKED
Name: match (3 excepted) (2 textless layout boxes not compared)
City: match (3 excepted) (3 textless layout boxes not compared)
Photo-compulsory, span "Your face, looking at the camera", present, absent, extra line
Photo-compulsory, div.face "Your face, looking at the camera", text, Your face, looking at the camera, (none)
Photo-compulsory: 2 differences (4 excepted) (2 textless layout boxes not compared)
Crop-photo, div.face "Your photo", text, Your photo, (none)
Crop-photo: 1 differences (3 textless layout boxes not compared)
Offline, div.face "Your photo", text, Your photo, (none)
Offline: 1 differences (3 textless layout boxes not compared)
Photo-not-saved, div.face "Your photo", text, Your photo, (none)
Photo-not-saved: 1 differences (3 textless layout boxes not compared)
```

### Review 3474-r1 fix (dt_53206cfc73a2)
- standIn now requires the descendant to have a transparent background and zero margin; otherwise pair as before.
- A used stand-in no longer exempts buttons inside it (`paired` excludes stand-in wrappers), so a textless icon button inside is still an extra.
- 3 tests added (inner background, inner margin, icon button): all 3 fail on the previous branch code, 26/26 pass now. Self-test ok. `npm run typecheck`: 0 errors.
- Both case files rerun on this code: the "After" list above is unchanged line for line.

## Differences left, one line each
- Ticket-option-3 / -close: gone (were the wrapper artefact).
- Crop-photo, Offline, Photo-not-saved: wrapper artefact gone; one left each, `div.face "Your photo"` own text is empty in the app (text sits in a child). Not seen on screen: the words are shown. A face-photo own-text artefact (same family, different shape: textless built box vs spec box that holds the text), not covered by this brief.
- Photo-compulsory: `div.face` / `span` same artefact as above; not a visible difference.
- Home-error: 3 extra `a.da-tap`; the owner decided (2026-12-17) tabs stay on this screen, covered only partly by the exceptions. Not a visible difference; unchanged by this PR. Real fix needs an exception edit in the cases file (outside this brief's files).
- Ticket-loading: 5 differences, identical before and after (loading line text; not this brief).
- Ticket-signed-out and Locked: cannot run (not reached) in both runs; unchanged.

## Phone QA
Sizes checked: 390x844 (the screen-check viewport, headless chromium). Walked: the 14 cases above by script, no manual look. Not verified: side-by-side screenshots by eye.

## Not verified
- tsc run on HEAD via `npm run typecheck` only (tsconfig.app.json); no src/ change.
- No PR opened by me (not asked); no label changes.
