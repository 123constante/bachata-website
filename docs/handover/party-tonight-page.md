# Handover: Tonight page redesign (dt_14858122c7b0)

Branch `claude/party-tonight-page`. Brief: `docs/briefs/party-tonight-page.md` on `brief/party-tonight-page`.

Done: everything in the brief is built and unit tested.
PR not opened by the worker: `gh pr create` is refused here (403, no GraphQL) and the ticket forbids `gh api`.
Left: 1) owner decision on the isolation seam (first section below); 2) open the PR if it does not exist, with the text below as its body; 3) add the Vercel preview URL (api.vercel.com is blocked in the worker sandbox); 4) one real signed-in join, leave and partner save.

tsc run on the final code: 0 errors in branch files.

The PR body, ready to paste:

---

The new Tonight page: join tonight's group chat, see who wants a dance partner, then a compact event list. Built from the frozen mockup (2026-12-30).

## Needs a decision before merge
`check:dancer-area-isolation` (rule c) is **red**. The brief asks Tonight to reuse the dancer app's party client and `PartnerStepOverlay`, but no Tonight file is on the seam list in `scripts/dancer-area-isolation-allowlist.json`, and the brief puts `scripts/**` off limits, so the list was not edited. All those imports sit in ONE file. The fix is one `seams` entry (plus its `seamNotes` line): `src/components/tonight/dancerAppSeam.ts`.

## What changed
- `src/pages/Tonight.tsx`: drawn title, compact rows. Near me is gone (`NearMeCta.tsx` deleted; `useGeolocation` / `haversineKm` stay, the home map uses them). `programSessionItems` and the London week list are kept. The intro sits under the list without the Near Me sentence.
- `src/components/tonight/`: join box, partner box, See who panel, reads, 2-hour remembered tap.
- `src/components/tonight/tonight-script.woff2`: the drawn title font. The mockup inlines it, but the site CSP refuses `data:` fonts.
- Outside the brief's Files: two entries in the `DOORS` table of `src/components/auth/SignInPopup.tsx` (drawn titles for the sign-in box). With `VITE_ENABLE_SIGNIN_POPUP` off, Tonight uses the normal sign-in page.
- After midnight, `get_tonight_meet_v1` state `open` does not say whether the caller is in for tonight, so only then the existing `get_party_week_v1` read is asked as well.

Inventory (29 items on the live page): 17 kept, 6 replaced (title, background, intro, empty state, loading, error), 6 removed (Near me button, working, on, refused, nearest line, distance badge).

Tests changed on purpose in `Tonight.test.tsx`: the Near me tests went with the feature, and "No events tonight" became "no line-up section", as the brief asks.

Size: 16 files with the handover against 14 in the brief (the font, the SignInPopup entries and the single seam file).

## Six situations
- [x] Signed out: number only; Join and See who go to sign-in and return
- [x] No signal: standard retry, button usable again, never "no events"
- [x] Reload or Back: state from the server, no second join, open panel closes on Back
- [x] Second save: a double tap sends one join or leave
- [x] Account type: no dancer profile gets the questions first; banned sees a reason
- [x] Off or not loaded: paused says so; no button while loading

## CI steps run locally
| Job / step | Result |
|---|---|
| typecheck (`tsc -p tsconfig.app.json`) | pass, 0 errors in branch files |
| unit tests, all 1892 files | 3 failures caused here, all fixed and re-run green; 21 others (integrityCouldNotRun, occurrenceProgram, eventViewCompat, publicEventPageLineup, signupSource, p3Roles, ticketList.routes) fail the same way on `main` in this sandbox |
| architecture-guard: integrity, legacy tables, legacy program RPCs, image widths, mojibake, going RPCs, onboarding write doors, P3 specs, artifact policy, entry point, script conventions, hook lint | pass |
| architecture-guard: `lint:architecture`, `check:images` (strict), `check:p3-refusal-reasons` | red, identical on `main` here |
| `check:dancer-area-isolation` | **red because of this PR** (see the top) |
| knip | pass, no new findings |
| production build, chunk cycles | pass |
| bundle budget, first-load requests | could not measure in this sandbox (bundle budget is the same on `main`) |
| lazy route CSS (gates nothing today) | red on `main` with 39 entries; 40 here, `dancer-color.css` now splits from `gigPoster.css` |
| e2e smoke | not run; no spec in it opens Tonight |

## Verified on real data
- Shapes surveyed: 2026-12-30 prod (read-only): London joined 2, partner 31; 46 looking, 399 No, 35 visible lookers, 5 looking with no role. London seekers by kind, role and own role: 19 combinations, including 3 rows with no kind and no role, "Lead and Follow", and an older kind "Competition prep". The four live function definitions were read for every state and error.
- Checks run: table-driven tests over those shapes and every server state; the CI steps above; browser walk with prod-shaped data.
- NOT verified: a real signed-in join, leave or partner save on production (no writes made); the sign-in e-mail round trip end to end; the Vercel preview; the bare `/tonight` route with its London week list in a browser (walked at `/city/london-gb/tonight`).
## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways spill in any of 11 states
- Walked: default, joined, chat open, left, banned, paused, quiet night, failed loads, See who ask, See who list, Join signed out to sign-in (mocked server, desktop Chromium emulating a phone)
- Not verified: a real phone; full, other-city and last-night-chat states in the browser (unit tests only); the partner step opened from Tonight in the browser (unit test with a stand-in)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBc9Qh7R4VqnVsQTm3
