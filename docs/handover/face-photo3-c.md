# Handover: face-photo3 cut-out (ticket dt_62f6cfd98a36)

- State: code complete on `claude/face-photo3-c`, PR #3772 (opened by the bot with a TO FILL body).
- Next step: replace that body with the text under the line. This session may not run `gh api`, so it could not paste it.
- Then try it on a real iPhone (Safari and Chrome) and an Android phone.

---

## Summary
- After the face checks pass, the background is removed on the phone and the person sits on the site orange `#ffa600`. Before this, `cutOutPhoto` always answered "no cut-out". The photo is sent nowhere for this.
- `public/photo-cutout/worker.js` is a classic worker using the self-hosted MediaPipe 0.10.14 and the 16 MB multiclass model (byte-identical to the one on the brief branch). CPU first, then GPU.
- Soft edge from the confidence mask. Specks are dropped (P767): the biggest region stays, and any other region of at least 20% of it, so both people of a couple stay.
- Same framing, longest side at most 1024 px, JPEG.
- The original is used when less than 3% of the picture is left, on any error, after 45 s of loading or after 10 s of cutting. The worker is ended after every run.
- Skip, another photo, going back to the move box and leaving the page all stop the worker. None of them counts as a failure.
- Failures are counted as `face_photo2:cut_failed` / `face_photo2:cut_slow`. "Almost nothing left" counts as `cut_failed`.

### For the reviewer
- **Chrome on an iPhone.** In a worker, MediaPipe asks `document` for a canvas when the browser is Chrome or Firefox on an iPhone, or Safari before 17. That always failed. The code review found it, it was reproduced with an iPhone Chrome user agent, and it is fixed by handing over our own canvas, with a test.
- **No reload (P309).** `reportClientErrorLazy` now returns its promise, so the cut-out can mark that load as optional. Otherwise a weak signal while counting a failure could reload the page and lose the photo. Shared cause, not fixed here: `faceFrame` reports without that marker.
- **Tests changed outside the brief's files.** `app/catchallGate.test.ts` pins the two new public files. The raffle `photoStep.test.tsx` stubs the cut-out as the other photo suites do; its assertions are unchanged.
- "Move the photo" is not on screen while the background is being removed, so that stop is a safeguard with no test of its own.
- No visual or wording change to `FaceUploader`.

### Six situations
- Signed out: n/a, the gate is unchanged.
- No signal: the model download fails and the original can be used. Tested, and walked in a browser with the model blocked.
- Reload or Back: leaving the page aborts the cut (tested).
- Second save: "Use this photo" is off while cutting (tested), and one upload is sent (walked).
- Account type: n/a, one shared uploader.
- Off or not loaded: no Worker, no OffscreenCanvas, no model or a slow model all give the original (tested).

### Hosting, read from the config
- CSP (`app/csp.ts`): `worker-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'` and `connect-src 'self'` cover the worker, the wasm and the model. No change needed. The real worker ran under those rules in a local server.
- `vercel.json`: no redirect or rewrite matches the new paths; they are plain static files. `middleware.ts` matches page paths only.
- Cloudflare: 16.4 MB is under the 25 MB limit for one static file.
- No service worker exists in the repo, so nothing precaches the model. It is requested only when a cut starts.
- Not checked on a live deploy.

## Verified on real data
- Shapes surveyed: read-only counts on `dancer_profiles.avatar_url`: 408 rows, 151 with no photo, 0 blank, 151 the person's own upload; by file type 145 jpg, 89 webp, 21 png. The cut-out only ever gets the uploader's own finished JPEG, so stored types do not reach it.
- Checks run: the real worker and model in headless Chromium on a real person photo (the public-domain NASA portrait of Eileen Collins, 1024x1024, not committed). Result: a clean person on orange with her hair edge kept, 1024x1024 JPEG, 104 KB, 0.8 s. The helmet she holds was removed with the background. A side-by-side of two people kept both. A picture of noise gave no cut-out. Only same-origin requests. One /code-review round: one finding, fixed. CI steps are in the table below.
- NOT verified: real phones (memory, speed, iPhone Safari and Chrome), the GPU fallback on a real GPU, a real couple photo, a real sign-in, upload or save, and the counted failure arriving in `client_error_reports` (the reporter is off in dev; unit-tested only).

## Phone QA
- Sizes checked: 390x844 and 320x640.
- Walked: /app/me/photo in a browser with a fake backend, the real face check and the real cut-out: pick, Next, "Removing the background", the two tiles, Use this photo, saved. Also Skip (the worker ends) and a blocked model (the original is offered, no reload). No sideways scroll.
- Not verified: a real phone. There is no preview URL: `claude/*` branches get no Vercel preview.

## CI steps, run locally
| CI step | Result |
|---|---|
| typecheck (both tsconfigs) | pass, 0 errors |
| unit suite (4 shards) and EdgeTtl | 44,867 passed. 17 failures in 5 files not touched here: 4 contract files that need a live database key, and `integrityCouldNotRun`. The same 17 are recorded for main in the last handovers. 3 more, in the raffle photo step, were caused by this PR and are fixed |
| hook lint, knip, dancer-area isolation, mojibake, BOM, integrity | pass |
| legacy tables, legacy program RPCs, image widths, P3 specs not skipped, entry-point, going legacy RPCs, artifact policy | pass |
| rpc-typing, wallclock-brand, onboarding write doors, P3 refusal reasons, architecture lint, `check:images` strict | red, same output on main |
| build, chunk cycles | pass |
| bundle budget, first-load requests, lazy route CSS | red or cannot measure, same on main |
| production-build smoke | 36 passed, 37 failed; the same 37 fail on main |
| e2e smoke suite | 148 passed, 49 skipped, 7 failed; the same 7 fail on main |
| e2e P3 suite | only `walk-p3-w4b2-person` (the organiser photo step) run: pass. The rest was not run |
| phone suite | stopped part-way: 107 of 514 run, 24 failed, all on organiser and teacher pages; the same 24 fail on main. The rest was not run |
| Lighthouse, document weight, SEO preview, preview shots | not run: they need a preview |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEwxcQSANYG4QBwNHk
