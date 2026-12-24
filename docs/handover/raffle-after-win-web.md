# Handover: raffle after a win, website (dt_78235cc80288)

Branch claude/raffle-after-win-web is pushed. **No PR was opened**: gh pr create is refused in this session (GraphQL) and the task forbids gh api. Open it with the title and body below. /code-review was not run.

Title: feat(raffle): after a win on the website: pick again, I can't come, Did they come?

---

## Summary
Raffle job 2 (website), built to `docs/briefs/raffle-after-win-web.md` on `brief/raffle-after-win-web`.
- Home: "Choose another night" card after a cancel or give-back, and "I can't come" under a ticket.
- New `/dashboard/cant-come?win&night` page (opening it only reads), and `/dashboard` forwards to `/app/home` for the cancel email link.
- `?again=1` on the winner link opens the pick list and skips "You won!".
- Organiser past night: "Did <name> come?" Yes / No.

The database functions and fields are built by another job. While they are missing, today's screens show. No new switch.

Decisions to check (not drawn or not specified):
- "I can't come" page after the one give-back is used: "You already gave a night back. There is nothing to change." (new words).
- Home shows one card: a ticket wins over a pick-again card.
- A failed organiser save keeps the previously saved answer highlighted, with "That did not save. Try again."
- A winner with several winners per night is read from `night.winners[]` if sent, else `night.winner`; each needs `win_id`.
- `pick_path` is used as sent, if it is a path on this site.

## Red checks to expect
- **Dancer-area isolation (rule a)**: the brief puts dancer-app and organiser files in one branch. The guard says adding a seam is the orchestrator's decision, so its allowlist is unchanged. It needs these listed: `organiser/p3/events/raffle/raffleApi.ts`, `raffleModel.ts`, `organiser/p3/r4/PastSheets.tsx`, `pastSheets.css`, `r4/__tests__/pastSheetsCame.test.tsx`, `raffle-win/__tests__/pickAgain.test.tsx` (all under `src/modules/`).

## Verified
- Vitest: 42569 passed, 18 failed. 17 of them fail the same way on clean `origin/main`; the 18th was this branch's (`/dashboard` missing from the site-path list), fixed and re-run green.
- `npx tsc --noEmit -p .`: 0 errors. `check:integrity` ok. `npm run build` ok.
- `npm run lint`: 7 of 40 links red, each naming files this branch does not touch.
- Local build: `check:bundle-budget` and `check:chunk-cycles` fail, and fail the same on clean `origin/main`.
- Browser walk at 390x844 and 320 wide with made-up data, in a temporary harness (pick-again card, give-back ask / failed / passed / used, organiser sheet): no sideways spill.

## Not verified
- Nothing against the real database: the new functions and fields do not exist yet. No production shape survey.
- Signed-in Home, the ticket card's "I can't come" link and the real route chrome were covered by tests only, not walked in a browser. Fraunces did not load in the harness.
- `check:first-load-requests` could not measure locally (exit 2, on main too). e2e specs not run.

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: browser walk of the pick-again card, give-back screens and organiser past-night sheet (harness, made-up data)
- Not verified: real phone, signed-in app flows, phone e2e suite

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCZauk2RmDvkNtM3eW
