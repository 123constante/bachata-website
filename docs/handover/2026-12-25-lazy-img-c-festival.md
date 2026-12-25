# Handover: lazy festival photos (PR #3647)

State: the work in the brief is done and pushed. tsc run on af0ee37: 0 errors in branch files.

Left to do
- Paste the description below into PR #3647. The bot opened it with TO FILL lines and this session could not edit it (gh pr is refused here, and the ticket forbids gh api).
- Owner to decide whether the small gain is worth merging: see "Read before expecting a speed gain".

Already red without this change
- Unit tests: eventViewCompat, latestEvents, occurrenceProgram, publicEventPageLineup (this session's database settings point at a host it cannot reach) and integrityCouldNotRun.
- Lint links: check:no-social-word, lint:architecture, check:rpc-typing, check:years-dancing-formatter and its self-test, check:wallclock-brand, check:journey-grid. eslint was skipped by the chain; run by hand on the small changed files it shows no errors.

## PR description

## Summary
The five photos below the hero on /festival/:slug were CSS backgrounds. They are now `<img loading="lazy">` (new `FestivalPhoto`); crops, classes, badge and hover scale are kept. A photo that fails to load renders nothing.

**Read before expecting a speed gain:** in the Chromium walk the page requested the same number of images at first paint before and after (11 and 8). At 390x844 the photos start 939 to 1579px down, and Chromium fetches lazy images well before they are on screen. The saving shows only where a photo is further down than that margin, or in a browser with a smaller one.

**Visible difference:** the organiser avatar's thin border (and the 1px line above the extra venue photo) used to show a tiled copy of the photo through it; it now shows the plain orange tint.

Outside the brief's file list: two comment lines in `src/lib/imageCdn.ts`. `cssUrl` lost its last caller, and it cannot be deleted because `check-image-widths.mjs` reads it.

## Test against the unfixed code
```
FAIL '.fh-av-clip' / '.nl-img' / '.v-img' / '.v-photo-extra' / '.o-avatar': lazy <img> with the right width and crop
FAIL the same five: a photo that fails to load leaves the plain box
AssertionError: expected null to be truthy
Tests  10 failed | 5 passed (15)
```
With the change: 15 passed.

## Before and after, 390x844
![before and after](https://github.com/123constante/bachata-website/blob/bb50d1f0f9efc7d3d77fc1db70bdcb847da87098/docs/handover/lazy-img-c-compare.png?raw=true)

Preview URL: none. vercel.json turns deployments off for claude/* branches.

## Verified on real data
- Shapes surveyed: 14 festivals read-only, counts only. All have a venue image and organiser photo, 12 have a venue gallery, 7 have teacher photos, none has picked headliners.
- Checks run: new test (15), tsc 0 errors, knip, dancer-area isolation, mojibake, image widths, integrity, check:images, full unit run, lint chain, browser walk with real festival data.
- NOT verified: real photo files (the walk used a test pattern), headliner boxes with real data (injected), a real phone, Safari. 17 unit tests in 5 files and 7 lint links fail here with and without this change. No code-review round run.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: /festival/tunisiabachatafestival2026 and /festival/budapestbachatafestival, all five boxes before and after, extra venue photo included; no sideways overflow at either size.
- Not verified: real phone, Safari, hover scale by hand, the headliner sheet in the browser.
