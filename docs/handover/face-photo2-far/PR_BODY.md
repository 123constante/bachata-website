## Summary
Dancer photo screen (flags.facePhoto2): the "too far away" rule (zoom square under 200px) was measured on the crop
after it was resized to 1024, so a small photo got a blurry zoom instead of the refusal. `judgeFrame` /
`frameFacePhoto` now take an optional `scale` (judged px per own px, default 1); PhotoScreen passes
`Math.max(1, OUTPUT_SIZE / cropRect(...).side)`.

Review fix (docs/review/3408-r1.md, BLOCK): the scale never counts under 1 (PhotoScreen and, as the shared cause, `judgeFrame`), so a large photo keeps main's rule: the zoom square is cut from the 1024 output and saved as is, and is never under 200px of it. A 4000px photo with a tiny face (52px square) is refused as far again. AvatarUpload and the other callers pass no scale and are unchanged. Flag off: no change.

## Verified on real data
- Shapes surveyed: no database read is involved (client-side picture sizes only); picture shapes tested: 300px, 800x600, 3000px, 4000px sources, one face and couple; 4000px source with a tiny face (52px square of the 1024 output).
- Checks run: review fix: vitest face + photo + profile + onboarding suites (23 files, 567 tests) green, 4 new/changed tests red on the unfixed head 23a2c09; tsc -p tsconfig.app.json 0 errors in branch files; check:mojibake clean. Earlier: vitest face suites (28 files, 483 tests) green, 6 new/changed tests red on the unfixed code; tsc 0 errors; check:mojibake clean; lint chain 34/40 (6 red links fail identically on main).
- NOT verified: the far/zoom answer with a real face photo in a browser (no face image in the sandbox); Vercel preview URL (api.vercel.com blocked by the sandbox network policy; see the Vercel check on the PR).
## Phone QA
- Sizes checked: 390x844 with the flag on, real MediaPipe detector.
- Walked: pick a 300px and a 3000px picture, crop, Next: refused card shows, nothing uploads, no horizontal scroll, no page errors.
- Not verified: the review fix (one number, no UI change) was not re-walked in a browser; a real face photo on a phone (owner phone check: a small selfie with the face far away should say "too far away").

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBeYGticSrTeWA3qDA
