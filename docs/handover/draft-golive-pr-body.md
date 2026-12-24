# A draft can be put live: red marks, one tap (P654)

An organiser sees every missing thing marked red where it is fixed, the button says how many are left, and one tap puts the draft live.

- One answer (`whatsLeft.ts`) drives the red marks, the number and the jump. Profile gaps are never counted.
- Passed dates of a repeating draft: `series.restart_from` and `series.set_lifecycle live` go in one run. The date is only ever a scheduled one the rule makes; otherwise it is red, "Pick a new date", and opens the first date sheet.
- A draft's venue and class are saved to the event, which the go-live check reads. Before, a one-off (and one night of a weekly draft) saved them to the single date, so the check stayed red. A class that sits on the date only is marked "Open and save this class"; saving moves it to the event, then takes it off the date.
- A one-off draft with no date shows all its boxes.
- A draft says "Save", never "Publish change".

## Verified on real data
- Shapes surveyed: read-only SELECT on prod, 2026-12-24, all 6 drafts (3 repeating, 2 one-off, 1 festival; the festival opens another editor). 5 have a passed first date, 1 has no date, 1 repeating draft has no rule and no coming date, 1 has 2 classes with no start time, 1 one-off has a class saved on its date only, 0 have a venue saved on a date only. All six server code lists are rows in `whatsLeft.test.ts`.
- Checks run: whole unit suite in two shards (42,574 passed; 17 failed, and the same 17 fail on `main` in this container: database contract tests with no network, and `integrityCouldNotRun`), `tsc -p tsconfig.app.json`, knip, mojibake, integrity, dancer-area isolation, legacy tables, legacy program RPCs. The new screen tests were run on `main` first: 16 of 18 fail there.
- NOT verified: no real draft was put live, on prod or on a copy (P5 of the plan). Nothing was written to prod. E2E specs and `/code-review` were not run.

## Phone QA
- Sizes checked: 390x844 and 320 wide, nothing spills sideways; the last item scrolls clear of the bar.
- Walked: the real app files in the prototype's harness with made-up data: weekly draft (jump, class sheet), one-off with a passed date (date sheet), ready draft (one tap, live note).
- Not verified: a real phone, the preview deployment, a signed-in walk against the real server.

## CI steps run locally
| Step | Result |
|---|---|
| tsc (app) | pass, no error in touched files |
| unit tests | pass except the 17 that also fail on `main` |
| knip | pass (557, baseline 557) |
| mojibake, integrity, isolation, legacy tables, legacy program RPCs | pass |
| lint:architecture, rpc-typing, images (strict) | exit 1; no touched file is named |
| other workflow steps, e2e-smoke | not run |

## Tests changed, and why
`firstDate`, `goLiveFixV2`, `goLiveFixWire`, `goLiveBarPayoutsFallback`, `nightTabGoLive`, `draftGoLive`, `nightBody.flag` and `waysInB2` described the old bar (grey button, reason line, list of gaps, second sheet). They now describe the approved one. The one-off "description" case went: the server no longer sends that code.

## Left open
- The class sheet still needs an end time, though the server needs a start only. That check is in `SessionSheetV2.tsx`, `programmeModel.ts` and `programmeSeriesModel.ts`, outside this brief.
- "The event was not saved" can leave an empty draft: not reproduced. That code is in `p3/new/useCreateSave.ts`, outside this brief, so nothing was changed.
- A one-off with a passed date shows no classes until it has a new date (as in the approved picture), so a missing class is counted only after that.

## Tap table
| Button | Destination | Prototype / OLD |
|---|---|---|
| Put it live, N things left | scrolls to the first red place | prototype |
| Put it live | goes live, then the live note | prototype |
| Class card, "Add a start time" | that class | prototype |
| + Add a class or party (red) | new class sheet | prototype |
| Add a venue | venue search | prototype |
| Add a way to pay | Tickets | prototype |
| Set up payouts | Get paid | brief step 6 |
| Add a flyer | flyer sheet | prototype |
| Name / Organisers row (red) | that row's sheet | prototype |
| Pick a new date | first date sheet | brief step 3 |
| Something else on the event | the server's section screen, else checks again | brief step 6 |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAubcrmBQZESFmM9ot
