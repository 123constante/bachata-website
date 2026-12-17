# Handover: screen-check slice 1 (dt_d6838a74bb71, fix round dt_4fe99ec36348)

Brief: brief/screen-check-s1 docs/briefs/screen-check-s1.md (sha d4513704). Branch claude/screen-check-s1.

## Done
- scripts/screen-check.mjs, scripts/lib/screenCheckCompare.mjs, scripts/screen-check.cases.mjs (6 poster cases), tests/screenCheckCompare.test.ts, docs/screen-check.md.
- `--self-test` passes (match = 0, planted colour = 1, unreachable = 2).
- Real run against origin/claude/signup-poster-walk-g (1dd5ecd): all 6 cases reached their screen, exit 1, output below.

## Left / next
- PR not opened: this worker was told never to run gh api (PR creation needs it). Open from https://github.com/123constante/bachata-website/pull/new/claude/screen-check-s1 with the body in this file.
- Differences below are for the walk-g workers to fix; nothing in src/ was touched here.
- Size: 5 files, ~510 lines (brief said ~400).

## Fix round (brief/screen-check-s1-fix v2, review docs/review/3463-r1.md)
- B1 anchored pairs compare text; B2 a blank built element is `text, <spec>, (none)` and font, weight, line height and colour are still compared; B3 extras are exact (no substring "known" test); B4 matching is one to one, and an unpaired button or line is an extra unless it sits inside a paired element (whose whole text was compared exactly); S1 textless non-container spec elements (textarea, button.mini, span.qr, ...) are matched by tag and nearest box and compared by x, y, width, height, else reported missing; textless containers (div, section, ...) are counted on every case line ("N textless layout boxes not compared"); S2 `collect` skips anything under an `opacity:0` ancestor; S3 the dev server spawns via the shell on win32, an `error` event becomes "cannot run" (exit 2), stop uses `taskkill /T` on win32; `screen-check-out/` is in .gitignore; review nit: a `noFake` case outside `--self-test` is refused (exit 2).
- Tests first: the 6 new tests (B1, B2, B3, B4, S1, S2) were run against the unfixed code (with `collect` temporarily exported so S2 could import it): 6 failed, 7 passed. On the fix: 13 of 13 pass.
- Not changed: S4 (PR #3463 body): this worker may not run gh api. Paste the body below into the PR.

## Run output (2026-12-17, fix round)
Branch `claude/signup-poster-walk-g` no longer exists (deleted after merge as #3459, head 1dd5ecd not fetchable); its squash is `main` 8f89350, so the run is against `main` 8f89350. Spec: `brief/signup-poster` docs/design/signup-poster/spec.

Coverage: 6 of 45 spec cases have a screen-check case (Name, City, Photo-compulsory, Crop-photo, Offline, Photo-not-saved; `_index.json` lists 46 entries, spec folder holds 45 case files). All 6 reached their screen.

Hidden before, now shown (8 lines, all the anchored photo circle, B1/B2): Crop-photo `div.face` text (none), fontSize 13.572px, lineHeight 20.358px, fontWeight 400; Offline and Photo-not-saved `div.face` text (none), lineHeight 24px. The spec circle carries the label "Your photo"; the built circle holds the image with no label. Nothing in the app was fixed. Every other line is identical to the slice-1 run.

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
Name: 9 differences (2 textless layout boxes not compared)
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
City: 16 differences (3 textless layout boxes not compared)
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
Photo-compulsory: 11 differences (2 textless layout boxes not compared)
Crop-photo, div.face "Your photo", text, Your photo, (none)
Crop-photo, div.face "Your photo", y, 192, 214
Crop-photo, div.face "Your photo", fontSize, 16px, 13.572px
Crop-photo, div.face "Your photo", lineHeight, normal, 20.358px
Crop-photo, div.face "Your photo", fontWeight, 600, 400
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
Crop-photo: 20 differences (3 textless layout boxes not compared)
Offline, a.photo-signup-back "‹", present, absent, extra button
Offline, span.photo-signup-n "8 of 9", present, absent, extra line
Offline, div.face "Your photo", text, Your photo, (none)
Offline, div.face "Your photo", y, 173, 197
Offline, div.face "Your photo", width, 194, 190
Offline, div.face "Your photo", height, 194, 190
Offline, div.face "Your photo", lineHeight, normal, 24px
Offline, div.face "Your photo", backgroundColor, rgb(253, 227, 221), rgba(0, 0, 0, 0)
Offline, div.face "Your photo", margin, 6px 78px 16px, 0px
Offline, h1 "Your photo", y, 76, 86
Offline, p "You are offline. You can still pick and ...", y, 117, 139
Offline, button.go "Use this photo", y, 756, 409
Offline, button.go "Use this photo", width, 354, 350
Offline, button.go "Use this photo", lineHeight, normal, 25.5px
Offline, button.go "Use this photo", color, rgb(107, 100, 91), rgb(107, 98, 87)
Offline, button.go "Use this photo", margin, 8px 0px 0px, 0px
Offline: 16 differences (3 textless layout boxes not compared)
Photo-not-saved, p.err "Your photo uploaded but we could not sav...", present, yes, missing
Photo-not-saved, a.photo-signup-back "‹", present, absent, extra button
Photo-not-saved, span.photo-signup-n "8 of 9", present, absent, extra line
Photo-not-saved, p.mx-0 "Something went wrong. Check your connect...", present, absent, extra line
Photo-not-saved, div.face "Your photo", text, Your photo, (none)
Photo-not-saved, div.face "Your photo", y, 154, 178
Photo-not-saved, div.face "Your photo", width, 194, 190
Photo-not-saved, div.face "Your photo", height, 194, 190
Photo-not-saved, div.face "Your photo", lineHeight, normal, 24px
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
Photo-not-saved: 20 differences (3 textless layout boxes not compared)
screenshots: <scratch>/out
EXIT 1
```

## PR body (paste into PR #3463)

## What
Screen check slice 1 (brief `brief/screen-check-s1`, fix round `brief/screen-check-s1-fix`): `scripts/screen-check.mjs` opens each case at 390x844 in Playwright chromium and compares the built screen with its mockup spec JSON: exact text, one-to-one matching (a duplicate or added button or line is a difference), box 2px, font size/line height, weight, colours, margin; textless leaves (textarea, qr box, icon button) by box. Exit 0/1/2; a case that never reaches its screen, or a dev server that cannot start, is 2. Six poster sign-up cases in `scripts/screen-check.cases.mjs`; how-to in `docs/screen-check.md`. Nothing under `src/` changed; every Supabase call is answered in the browser from fake data.

Coverage: 6 of 45 spec cases (Name, City, Photo-compulsory, Crop-photo, Offline, Photo-not-saved); all 6 reach their screen.

Run against main 8f89350 (= walk-g, merged as #3459): exit 1, output in `docs/handover/screen-check-s1.md`.

## Verified on real data
- Shapes surveyed: none from prod by design (brief: no prod reads); fake profiles shaped like `my_dancer_edit_v1` (new dancer, name only, everything but photo) and the six spec JSON files from `brief/signup-poster`.
- Checks run: `npx vitest run tests/screenCheckCompare.test.ts` (13 passed; the 6 new tests failed on the unfixed code first); `node scripts/screen-check.mjs --self-test` (3/3 ok); real six-case run (6 reached, exit 1); `npm run lint` (6 links red, the same 6 are red on main, none touch these files); knip (no finding in screen-check files); `npx tsc --noEmit -p .` (0 errors); `npm run check:mojibake` (clean); `node scripts/check-script-conventions.mjs` (passed).
- NOT verified: Windows start (no Windows machine; S3 is code-read only); full unit suite not run; PR CI per job not observed (no gh api for this worker); no preview needed (no UI change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCEN1ymvX6pqrWMf7b
