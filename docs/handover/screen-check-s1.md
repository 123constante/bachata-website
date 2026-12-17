# Handover: screen-check slice 1 (dt_d6838a74bb71)

Brief: brief/screen-check-s1 docs/briefs/screen-check-s1.md (sha d4513704). Branch claude/screen-check-s1.

## Done
- scripts/screen-check.mjs, scripts/lib/screenCheckCompare.mjs, scripts/screen-check.cases.mjs (6 poster cases), tests/screenCheckCompare.test.ts, docs/screen-check.md.
- `--self-test` passes (match = 0, planted colour = 1, unreachable = 2).
- Real run against origin/claude/signup-poster-walk-g (1dd5ecd): all 6 cases reached their screen, exit 1, output below.

## Left / next
- PR not opened: this worker was told never to run gh api (PR creation needs it). Open from https://github.com/123constante/bachata-website/pull/new/claude/screen-check-s1 with the body in this file.
- Differences below are for the walk-g workers to fix; nothing in src/ was touched here.
- Size: 5 files, ~510 lines (brief said ~400).

## Run output (walk-g, 2026-12-17)
```
Name, button.go "Continue", width, 354, 350
Name, button.go "Continue", margin, 8px 0px 0px, 0px
Name, button.back "‹", lineHeight, normal, 13.3333px
Name, h1 "What do we call you?", width, 350, 346
Name, p "Your first name is enough.", width, 350, 346
Name, p "Your first name is enough.", color, rgb(107, 100, 91), rgb(107, 98, 87)
Name, input.f, width, 350, 346
Name, div.why "Enter your first name to continue.", width, 354, 350
Name, div.why "Enter your first name to continue.", lineHeight, normal, 18px
Name: 9 differences
City, button.go "Continue", width, 354, 350
City, button.go "Continue", margin, 8px 0px 0px, 0px
City, button.back "‹", lineHeight, normal, 13.3333px
City, h1 "Where do you dance?", width, 350, 346
City, p "Every city is open. Type to search.", width, 350, 346
City, p "Every city is open. Type to search.", color, rgb(107, 100, 91), rgb(107, 98, 87)
City, input.f, width, 350, 346
City, button.o "London", width, 350, 346
City, button.o "Birmingham", width, 350, 346
City, button.o "Leeds", width, 350, 346
City, button.o "Sheffield", width, 350, 346
City, button.o "Manchester", width, 350, 346
City, button.q "Not listed? Message us and we add your c...", x, 40.8, 35.5
City, button.q "Not listed? Message us and we add your c...", width, 304.4, 311
City, button.q "Not listed? Message us and we add your c...", lineHeight, normal, 36px
City, button.q "Not listed? Message us and we add your c...", margin, 0px 22.7969px 0px 22.7812px, 0px
City: 16 differences
Photo-compulsory, div.face "Your face, looking at the camera", margin, 6px 78px 16px, 0px 76px 16px
Photo-compulsory, button.go "Use this photo", width, 354, 350
Photo-compulsory, button.go "Use this photo", margin, 8px 0px 0px, 0px
Photo-compulsory, button.back "‹", lineHeight, normal, 13.3333px
Photo-compulsory, h1 "Show us your face", width, 350, 346
Photo-compulsory, p "A photo is required. Partners and organi...", width, 350, 346
Photo-compulsory, p "A photo is required. Partners and organi...", color, rgb(107, 100, 91), rgb(107, 98, 87)
Photo-compulsory, button.o "Take photo", width, 350, 346
Photo-compulsory, button.o "Choose from my photos", width, 350, 346
Photo-compulsory, div.why "Add a photo to continue.", width, 354, 350
Photo-compulsory, div.why "Add a photo to continue.", lineHeight, normal, 18px
Photo-compulsory: 11 differences
Crop-photo, div.face "Your photo", y, 192, 214
Crop-photo, div.face "Your photo", backgroundColor, rgb(253, 227, 221), rgb(0, 0, 0)
Crop-photo, h1 "Your photo", y, 76, 86
Crop-photo, p "Drag to position, pinch or use the slide...", y, 117, 139
Crop-photo, input, y, 404, 424
Crop-photo, input, height, 16, 44
Crop-photo, input, fontSize, 13.3333px, 14px
Crop-photo, input, lineHeight, normal, 21px
Crop-photo, input, color, rgb(16, 16, 16), rgb(21, 19, 17)
Crop-photo, button.o "Choose a different photo", y, 422, 484
Crop-photo, button.o "Choose a different photo", lineHeight, normal, 25.5px
Crop-photo, button.o "Choose a different photo", margin, 0px 0px 10px, 0px
Crop-photo, button.go "Next", y, 756, 780
Crop-photo, button.go "Next", width, 354, 350
Crop-photo, button.go "Next", lineHeight, normal, 25.5px
Crop-photo, button.go "Next", margin, 8px 0px 0px, 0px
Crop-photo: 16 differences
Offline, a.photo-signup-back "‹", present, absent, extra button
Offline, span.photo-signup-n "8 of 9", present, absent, extra line
Offline, div.face "Your photo", y, 173, 197
Offline, div.face "Your photo", width, 194, 190
Offline, div.face "Your photo", height, 194, 190
Offline, div.face "Your photo", backgroundColor, rgb(253, 227, 221), rgba(0, 0, 0, 0)
Offline, div.face "Your photo", margin, 6px 78px 16px, 0px
Offline, h1 "Your photo", y, 76, 86
Offline, p "You are offline. You can still pick and ...", y, 117, 139
Offline, button.go "Use this photo", y, 756, 409
Offline, button.go "Use this photo", width, 354, 350
Offline, button.go "Use this photo", lineHeight, normal, 25.5px
Offline, button.go "Use this photo", color, rgb(107, 100, 91), rgb(107, 98, 87)
Offline, button.go "Use this photo", margin, 8px 0px 0px, 0px
Offline: 14 differences
Photo-not-saved, p.err "Your photo uploaded but we could not sav...", present, yes, missing
Photo-not-saved, a.photo-signup-back "‹", present, absent, extra button
Photo-not-saved, span.photo-signup-n "8 of 9", present, absent, extra line
Photo-not-saved, p.mx-0 "Something went wrong. Check your connect...", present, absent, extra line
Photo-not-saved, div.face "Your photo", y, 154, 178
Photo-not-saved, div.face "Your photo", width, 194, 190
Photo-not-saved, div.face "Your photo", height, 194, 190
Photo-not-saved, div.face "Your photo", backgroundColor, rgb(253, 227, 221), rgba(0, 0, 0, 0)
Photo-not-saved, div.face "Your photo", margin, 6px 78px 16px, 0px
Photo-not-saved, h1 "Your photo", y, 76, 86
Photo-not-saved, p "This is how people will see you.", y, 117, 139
Photo-not-saved, button.o "Take another", y, 410, 499.2
Photo-not-saved, button.o "Take another", lineHeight, normal, 25.5px
Photo-not-saved, button.o "Take another", margin, 0px 0px 10px, 0px
Photo-not-saved, button.go "Try again", y, 756, 437.2
Photo-not-saved, button.go "Try again", width, 354, 350
Photo-not-saved, button.go "Try again", lineHeight, normal, 25.5px
Photo-not-saved, button.go "Try again", margin, 8px 0px 0px, 0px
Photo-not-saved: 18 differences
screenshots: /tmp/claude-0/-home-user-bachata-website/a73714c3-ccf4-58e9-94e5-695de64b8e10/scratchpad/out
EXIT 1
```

## PR body (paste when opening the PR)

## What
Screen check slice 1 (brief `brief/screen-check-s1`): `scripts/screen-check.mjs` opens each case at 390x844 in Playwright chromium and compares the built screen with its mockup spec JSON (box 2px, font size/line height, weight, colours, margin; missing spec text and extra buttons/lines). Exit 0/1/2; a case that never reaches its screen is 2. Six poster sign-up cases in `scripts/screen-check.cases.mjs`; how-to in `docs/screen-check.md`. Nothing under `src/` changed; every Supabase call is answered in the browser from fake data.

Inventory coverage: 6 of 6 slice-1 cases (Offline, Photo-not-saved, Crop-photo, Photo-compulsory, Name, City) reach their screen; 0 GAPs.

## Run against claude/signup-poster-walk-g (1dd5ecd)
```
Name, button.go "Continue", width, 354, 350
Name, button.go "Continue", margin, 8px 0px 0px, 0px
Name, button.back "‹", lineHeight, normal, 13.3333px
Name, h1 "What do we call you?", width, 350, 346
Name, p "Your first name is enough.", width, 350, 346
Name, p "Your first name is enough.", color, rgb(107, 100, 91), rgb(107, 98, 87)
Name, input.f, width, 350, 346
Name, div.why "Enter your first name to continue.", width, 354, 350
Name, div.why "Enter your first name to continue.", lineHeight, normal, 18px
Name: 9 differences
City, button.go "Continue", width, 354, 350
City, button.go "Continue", margin, 8px 0px 0px, 0px
City, button.back "‹", lineHeight, normal, 13.3333px
City, h1 "Where do you dance?", width, 350, 346
City, p "Every city is open. Type to search.", width, 350, 346
City, p "Every city is open. Type to search.", color, rgb(107, 100, 91), rgb(107, 98, 87)
City, input.f, width, 350, 346
City, button.o "London", width, 350, 346
City, button.o "Birmingham", width, 350, 346
City, button.o "Leeds", width, 350, 346
City, button.o "Sheffield", width, 350, 346
City, button.o "Manchester", width, 350, 346
City, button.q "Not listed? Message us and we add your c...", x, 40.8, 35.5
City, button.q "Not listed? Message us and we add your c...", width, 304.4, 311
City, button.q "Not listed? Message us and we add your c...", lineHeight, normal, 36px
City, button.q "Not listed? Message us and we add your c...", margin, 0px 22.7969px 0px 22.7812px, 0px
City: 16 differences
Photo-compulsory, div.face "Your face, looking at the camera", margin, 6px 78px 16px, 0px 76px 16px
Photo-compulsory, button.go "Use this photo", width, 354, 350
Photo-compulsory, button.go "Use this photo", margin, 8px 0px 0px, 0px
Photo-compulsory, button.back "‹", lineHeight, normal, 13.3333px
Photo-compulsory, h1 "Show us your face", width, 350, 346
Photo-compulsory, p "A photo is required. Partners and organi...", width, 350, 346
Photo-compulsory, p "A photo is required. Partners and organi...", color, rgb(107, 100, 91), rgb(107, 98, 87)
Photo-compulsory, button.o "Take photo", width, 350, 346
Photo-compulsory, button.o "Choose from my photos", width, 350, 346
Photo-compulsory, div.why "Add a photo to continue.", width, 354, 350
Photo-compulsory, div.why "Add a photo to continue.", lineHeight, normal, 18px
Photo-compulsory: 11 differences
Crop-photo, div.face "Your photo", y, 192, 214
Crop-photo, div.face "Your photo", backgroundColor, rgb(253, 227, 221), rgb(0, 0, 0)
Crop-photo, h1 "Your photo", y, 76, 86
Crop-photo, p "Drag to position, pinch or use the slide...", y, 117, 139
Crop-photo, input, y, 404, 424
Crop-photo, input, height, 16, 44
Crop-photo, input, fontSize, 13.3333px, 14px
Crop-photo, input, lineHeight, normal, 21px
Crop-photo, input, color, rgb(16, 16, 16), rgb(21, 19, 17)
Crop-photo, button.o "Choose a different photo", y, 422, 484
Crop-photo, button.o "Choose a different photo", lineHeight, normal, 25.5px
Crop-photo, button.o "Choose a different photo", margin, 0px 0px 10px, 0px
Crop-photo, button.go "Next", y, 756, 780
Crop-photo, button.go "Next", width, 354, 350
Crop-photo, button.go "Next", lineHeight, normal, 25.5px
Crop-photo, button.go "Next", margin, 8px 0px 0px, 0px
Crop-photo: 16 differences
Offline, a.photo-signup-back "‹", present, absent, extra button
Offline, span.photo-signup-n "8 of 9", present, absent, extra line
Offline, div.face "Your photo", y, 173, 197
Offline, div.face "Your photo", width, 194, 190
Offline, div.face "Your photo", height, 194, 190
Offline, div.face "Your photo", backgroundColor, rgb(253, 227, 221), rgba(0, 0, 0, 0)
Offline, div.face "Your photo", margin, 6px 78px 16px, 0px
Offline, h1 "Your photo", y, 76, 86
Offline, p "You are offline. You can still pick and ...", y, 117, 139
Offline, button.go "Use this photo", y, 756, 409
Offline, button.go "Use this photo", width, 354, 350
Offline, button.go "Use this photo", lineHeight, normal, 25.5px
Offline, button.go "Use this photo", color, rgb(107, 100, 91), rgb(107, 98, 87)
Offline, button.go "Use this photo", margin, 8px 0px 0px, 0px
Offline: 14 differences
Photo-not-saved, p.err "Your photo uploaded but we could not sav...", present, yes, missing
Photo-not-saved, a.photo-signup-back "‹", present, absent, extra button
Photo-not-saved, span.photo-signup-n "8 of 9", present, absent, extra line
Photo-not-saved, p.mx-0 "Something went wrong. Check your connect...", present, absent, extra line
Photo-not-saved, div.face "Your photo", y, 154, 178
Photo-not-saved, div.face "Your photo", width, 194, 190
Photo-not-saved, div.face "Your photo", height, 194, 190
Photo-not-saved, div.face "Your photo", backgroundColor, rgb(253, 227, 221), rgba(0, 0, 0, 0)
Photo-not-saved, div.face "Your photo", margin, 6px 78px 16px, 0px
Photo-not-saved, h1 "Your photo", y, 76, 86
Photo-not-saved, p "This is how people will see you.", y, 117, 139
Photo-not-saved, button.o "Take another", y, 410, 499.2
Photo-not-saved, button.o "Take another", lineHeight, normal, 25.5px
Photo-not-saved, button.o "Take another", margin, 0px 0px 10px, 0px
Photo-not-saved, button.go "Try again", y, 756, 437.2
Photo-not-saved, button.go "Try again", width, 354, 350
Photo-not-saved, button.go "Try again", lineHeight, normal, 25.5px
Photo-not-saved, button.go "Try again", margin, 8px 0px 0px, 0px
Photo-not-saved: 18 differences
screenshots: /tmp/claude-0/-home-user-bachata-website/a73714c3-ccf4-58e9-94e5-695de64b8e10/scratchpad/out
EXIT 1
```

## Verified on real data
- Shapes surveyed: none from prod by design (brief: no prod reads); the cases use fake profiles shaped like `my_dancer_edit_v1` fixtures (new dancer, name only, everything but photo) and the six spec JSON files.
- Checks run: `node scripts/screen-check.mjs --self-test` (3/3 ok); real run above (6 cases reached, exit 1); `npx vitest run tests/screenCheckCompare.test.ts` (6 passed); `npx tsc --noEmit -p .` (0 errors in branch files); eslint on the 4 code files (clean); `node scripts/check-script-conventions.mjs` (passed); knip (no finding in the new files).
- NOT verified: full `npm run lint` chain and full unit suite not run; PR CI not observed (PR not opened by this worker); preview URL not applicable (no UI change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiELGmVWucUtEF9Pkkr
