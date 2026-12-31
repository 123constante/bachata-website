## Summary
An admin on Android can share a flyer (pictures, words or both) to "Flyer inbox". A small service worker keeps the share on the phone, the inbox page uploads it, adds one card with `flyer_inbox_add_v1` and starts `flyer-inbox-read`. Nothing on the calendar changes.

To use it: open `/account/flyer-inbox` in Chrome on the phone as an admin, then Chrome menu, "Add to Home screen". "Flyer inbox" then shows in the share sheet.

Where this differs from the brief:
- **Picture path is `<uid>/<client_key>-<n>.<ext>`, not `<uid>/<client_key>/<n>.jpg`.** The live `flyer_inbox_add_v1` allows one folder only (`^uid/[A-Za-z0-9._-]+$`), so the brief's path would be refused as `bad_pictures`. The ending is `webp` or `jpg`, whichever the re-encode made.
- **With no signal the worker answers with its own small page** ("Got it. No signal, so it is kept on this phone"). The inbox page cannot load offline and nothing may be cached. It moves on to the inbox when the signal is back.
- **Extra words on the drawn "Got it" screen** for sending, no signal and "You already had this one". The drawn "Reading it now" shows only once the card exists.
- **Size:** 872 lines of code in the 10 files, over the 800 cap; 374 are tests. This body is an 11th file.

**Fix 1 (review 3946-r1): a share that partly waits already loses nothing.** The live `flyer_inbox_add_v1` answers "already here" when any one picture is on a waiting card, and stores nothing. The page now compares that card's `image_sha256` and `words` with the share and sends the rest as a card of its own (only the missing pictures; the words only if the card does not have those very words; words alone if no picture is left). The share leaves the phone only when all of it is on a card. The new card's key is the share's key plus a hash of what it holds, so a retry gives the same card. Opening the inbox, or leaving and coming back, while the card is being added starts one paid read, not two.

**To undo this after it ships:** replace `public/share-sw.js` with a worker that unregisters itself. Do not just delete the file or revert: the worker stays installed on admin phones and goes on storing shares nobody sends.

Known limits of fix 1:
- Sharing a waiting picture with the same new words twice, as two separate shares, makes two cards with only those words. The server compares pictures, not words.
- If the answer to the extra card is lost, and both cards are cleared from the inbox before the retry, the retry adds the share once more.
- The one-read rule is per open page. The same share being sent from two open windows at the same moment can still start two reads.

Not fixed here, because each needs a file outside the brief:
- **Share lost if the worker is gone.** If Chrome's site data is cleared, the installed app still shows in the share sheet, and the share goes to the server, which has no page for it. Fix: a server route for `/account/flyer-inbox/receive` that sends the person to `?share=failed`.
- **Two admins on one phone.** A share still waiting when one admin signs out is uploaded under the next admin who opens the inbox. The brief keeps shares through sign-out, and the worker cannot know who is signed in. Clearing it at sign-out belongs in `src/lib/personScopedStorage.ts`.
- **Another website could post a form to the share address** in the admin's browser. The worst it can do is add a junk card.
- **A share the server says is already here** leaves its uploaded pictures unused in the private bucket.

## Verified on real data
- Shapes surveyed: read-only on production: the live `flyer_inbox_add_v1`, the bucket limits (5 MB; jpeg, png, webp), its three storage policies and the live `flyer-inbox-read` source. `flyer_inbox_card` has 0 rows, so there are no real cards to compare with.
- Fix 1, read-only on production on 31 December 2026: the live `_flyer_inbox_card_json_v1` is the whole card row without `created_by`, so `image_sha256`, `words` and `client_key` are returned; `flyer_inbox_card` still has 0 rows. The tests use a copy of the live add rule, not real cards.
- Checks run: the first build's 46 new tests (`shareUpload.test.ts`, `shareSw.test.ts`); the job table below, which is the first build's run (fix 1's own run is under it); one review round, 6 findings: 3 fixed, 2 listed above, 1 not a bug (it assumed a repeated key answers `already_here: true`; the live function answers false).
- NOT verified: a real upload, card or read on production (access was read-only); the preview deployment (this sandbox cannot reach Vercel); that the preview serves the two new public files as static files, which `catchallGate.test.ts` asks a person to confirm.

| CI job | Step | Result here |
|---|---|---|
| unit-tests | `test:unit`, 4 shards | 19 fail, 48,761 pass. 12 call the live database, which this sandbox blocks. 5 in `integrityCouldNotRun` and 1 in `ticketList.routes` also fail alone and touch none of these files. `dancerTicketsTab` failed once under load and passes alone. Run before the review fixes; `app/` and the flyer inbox were run again after them: 4,080 pass |
| typecheck | `tsc -p tsconfig.app.json` | 0 errors in branch files. `tsc --noEmit -p .` also gives 0, but it checks no files (`files: []`) |
| typecheck | `check:rpc-typing`, `check:wallclock-brand` | red, no finding in these files; #3943 reported both red on `main` |
| knip-guard | `check-knip.mjs` | pass |
| architecture-guard | integrity, legacy tables, legacy program RPCs, mojibake, dancer isolation | pass |
| architecture-guard | `check:images` (strict) | red, no finding in these files |
| architecture-guard | `lint:architecture` | 51 findings, none in these files; #3943 reported the same 51 on `main` |
| perf-budget | build, `check:chunk-cycles` | pass |
| perf-budget | `check:lazy-route-css`, `check:bundle-budget` | red here; #3943 reported both red on `main` |
| perf-budget | `check:doc-weight`, `check:first-load-requests`, lighthouse | not run |
| e2e-smoke, seo-check | all | not run |

Fix 1's own run: `test:unit` in full: 48,716 pass, 17 fail in 5 files; the same 17 fail on `main` in this sandbox (the four live-database contract files and `integrityCouldNotRun`). `tsc`: 0 errors in changed files. knip, dancer isolation, mojibake, integrity, legacy tables, legacy program RPCs: pass. `check:rpc-typing`, `check:wallclock-brand`, `lint:architecture`, `check:images` (strict): red, no finding in these files. One review round: 1 finding, fixed. 20 new tests: 16 were seen failing before their fix, 4 cover cases the old code already had right. Fix 1 adds 178 lines of code and tests, over its 150-line cap. Not run: the build, perf budget, e2e, seo-check, a new browser walk (no screen changed).

Build rules:
1. Saves: one send at a time per page; the server's `client_key` stops a second card. "a share lands: sending, then Got it", "closed after the upload", "the inbox is opened while the card is being added: one card, one read", "a picture is missing and the second call fails or its answer is lost".
2. n/a: nothing is merged, copied or deleted on the server.
3. Loading, error, offline: "no signal: held and said", "storage refused", "a share that can never be sent waits above the list".
4. Data shapes: the refusal table in `sendShare` (11 pictures, not a picture, empty, 4,001 characters, nothing); the 12 shapes in "part of the share waits already".
5. Changed rule: only the manifest link in `app/root.tsx`. "only the inbox pages link the inbox manifest".
6. Typed input: n/a, nothing is typed. The share itself survives sign-in, reload, no signal and a failed send.
7. Guard changed: the pinned list in `catchallGate.test.ts` gains the two new files.

## Phone QA
- Sizes checked: 390x844 and 320x640, production build in Chromium with the real service worker and a fake server
- Walked: share 2 pictures with words, Got it, reload (still one card), inbox; Instagram link; 11 pictures, then Remove; a PDF; failed send; no signal, then back; app closed mid upload; not an admin (nothing uploads); signed out (share kept, sign-in opens with the way back); storage failed. Nothing spills sideways and every button in the page is at least 44px tall.
- Not verified: a real Android phone: installing it, the share sheet, and what WhatsApp and Instagram really send

| Button | Destination | Prototype/OLD |
|---|---|---|
| Open the inbox (Got it) | the inbox list | prototype |
| Open the inbox (Instagram) | the inbox list; the link is taken off the phone | prototype |
| Open the inbox (no signal page) | the inbox, once there is signal | prototype style |
| Try again (not sent) | stays, sends again | site standard |
| Remove (can never be sent) | the inbox list; the share is taken off the phone | prototype style |

Preview: not known from this sandbox

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCq1MWJBvMF9SjRjHM
