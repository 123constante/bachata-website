# face-photo s5: inventory of every way out of the dancer photo screen

Screen: `src/modules/dancer-app/screens/photo/PhotoScreen.tsx` (route `/app/me/photo`, rendered inside
`DancerAppShell` via `DancerAppRoutes`). "During the check" = `flags.facePhoto` on and a check in flight
(`useFaceCheck.checking`). A check started from a screen that has since unmounted, or after `cancel()`,
is ignored: no upload, no state, no toast, no navigation (generation counter in `useFaceCheck`).

## Screen controls

| # | Control | Phase | Without the check | During the check |
|---|---|---|---|---|
| 1 | "Take photo" file input (`photo-input-camera`) | pick | decode, go to crop | not on screen (checks run in crop/preview only); a pick also calls `cancel()` |
| 2 | "Choose from my photos" file input (`photo-input-library`) | pick | decode, go to crop | as 1 |
| 3 | "Back" / "Back to setup" link (`photo-back`, only with `?return=`) | pick | navigates to `return` | not reachable from a running check (pick has none) |
| 4 | "Back" / "Back to setup" link | crop | navigates to `return` | **stays live**; screen unmounts, answer ignored (test: leaving during the check) |
| 5 | "Next" (`photo-crop-done`) | crop | renders crop, preview | **disabled**, reads "Checking your photo&hellip;"; a 2nd tap starts nothing (busy ref) |
| 6 | "Choose a different photo" (`photo-crop-another`) | crop | back to pick | **disabled** |
| 7 | Crop box drag / pinch (pointer events) | crop | pans / zooms | **ignored** (`frozen`) |
| 8 | Crop box wheel | crop | zooms | **ignored** |
| 9 | Crop box keys (arrows, + = -) | crop | pans / zooms | **ignored** |
| 10 | Zoom slider (`photo-zoom`) | crop | zooms | **disabled** |
| 11 | "Use this photo" / "Try again" (`photo-use`) | preview | upload + save | only checks when the crop answered `unchecked` once: **disabled**, reads "Checking your photo&hellip;"; a 2nd tap starts nothing |
| 12 | "Take another" (`photo-another`) | preview | back to pick | **disabled** while that re-check runs (as it is while Saving) |
| 13 | "Try again" (profile load error, GhostButton) | any | refetches profile | unaffected; no navigation |
| 14 | "Think this is wrong? Message us" (`face-help`) | crop, 2nd refusal on | n/a | only shown after a check answered; opens WhatsApp in a new tab, screen stays |

## Shell (DancerAppShell)

| # | Control | Shown when | During the check |
|---|---|---|---|
| 15 | Bottom tabs (`dancer-app-tab-*`) | not focus mode | live; leaving unmounts the screen, answer ignored (test: leaving during the re-check) |
| 16 | Locked tab (opens "What are you?" sheet) | ticketing on, profile unfinished | live; sheet only, screen stays mounted, check completes normally |
| 17 | Site home link (`site-home-link`, both looks) | always | live; leaving unmounts, answer ignored |
| 18 | "Not now" (`dancer-app-not-now`) | focus mode (setup) | live; leaving unmounts, answer ignored |
| 19 | Switcher rows (SwitcherGate) | not focus mode | live; leaving unmounts, answer ignored |
| 20 | Bell (DancerBell) | bell flag on | live; leaving unmounts, answer ignored |
| 21 | Browser back / OS back gesture | always | unmount, answer ignored |

## Parents (how people arrive; each is a way back via `?return=`)

| # | Entry | `return` | Back label |
|---|---|---|---|
| 22 | Setup step (`onboarding/steps.tsx`, `PHOTO_HANDOFF`) | `/app/welcome` | "Back to setup" |
| 23 | Edit / other steps (`steps.tsx` with `return=`) | that path | "Back" |
| 24 | Me tab / next-step card (`nextStep.ts PHOTO_PATH`) | none | no link; tabs are the way back |
| 25 | Organiser wizard (`organiser/wizard/registry.tsx DANCER_PHOTO_PATH`) | none / given | as 23 / 24 |

No leave guard is registered by this screen (main does not either): leaving mid-check is allowed and
the late answer is dropped.

## Object URLs

- Preview URL: revoked by the existing effect when it changes or on unmount (main).
- Refusal thumbnail URL: owned by `useFaceCheck`; revoked when the box is replaced, cleared
  (next check, new pick, Choose a different photo, Take another) or on unmount.

## Spec differences kept as main (brief: existing parts stay)

- Pick/crop words colour is `var(--mut)` (NOTE_MUTED), spec `rgb(21,19,17)`.
- Crop box is 300px with radius 12 (box-model of main); spec 270x270, 3px border, radius 4.
- Disabled ghost pills ("Choose a different photo", "Take another") while checking: fixed in fix 1 with a `data-checking` marker and one rule in `posterPhoto.css` (the `button:not(:first-child)` rule had beaten `:disabled`); now `rgb(107,98,87)` fill as spec case 07.
- Preview "This is how people will see you." keeps main's bordered note; spec 08 shows a plain line;
  preview image is main's 50% square with radius 12, spec 150x150 round.
- Zoom label `fontSize 14` (main), spec 15px/21px.
- Pick, flag on: the first line reads "This is how people find you." (spec 01); the leading
  "Head and shoulders, facing the camera." of main is dropped because the rule line above now says it.
  Flag off keeps main's words.

## Coverage

25 exits/controls listed; 25 have a defined behaviour during the check. Tested directly: 4, 5, 6, 7/9
(keys), 10, 11, 15 (Me tab), plus double tap on 5 and 11. Not tested by a spec: 8, 12, 13, 14, 16-21
(all route through unmount, which the two "leaving" tests cover).
