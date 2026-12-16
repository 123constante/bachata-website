# Handover: signup-poster S5b1 (styles, years, partner) [dt_2293e90c2e97]

Branch `claude/signup-poster-s5b1`, brief `brief/signup-poster-s5b1:docs/briefs/signup-poster-s5b1.md` (sha 06aa371).

## Done
- `PosterSteps.tsx`: `PosterStyles` (pill chips from the lazy `FAVORITE_STYLE_OPTIONS`; a stored off-list style stays shown), `PosterYears` (rows from `ladderRows()`; stored year starts selected and centred in the scrolling list), `PosterPartner` (Yes only selects), `PosterPartnerSheet` (Close keeps the draft, Save disabled with the spec reason until kind + role + years, `PARTNER_DETAILS_MAX`). `Foot` takes an `id` so the sheet's Save is `partner-sheet-continue`. City search Enter ignores `isComposing`.
- `OnboardingV3.tsx`: flag ON renders the poster steps; years saves `dance_started_year` only and sends nothing when untouched/unchanged; Continue with Yes opens the sheet, with No saves `partnerDelta`; sheet Save closes the sheet and saves `partnerDelta` (a failure shows on the partner screen, draft kept, Continue reopens it filled). Back closes the sheet. Flag OFF branches unchanged.
- `posterSignup.css`: chips, scrolling year rows (Continue stays at y=756), fixed sheet from y=60 with Save at y=756, Roles disabled Continue `box-shadow: none`. All under `.dancer-app[data-look="poster"]`.
- `tests/client/onboardingPosterPicks.test.tsx`: 14 tests (saves, failures incl. rate limit and offline, Back after failure, unchanged years sends nothing, Close/reopen keeps draft, sheet Save failure, flag OFF).

## PR body (no PR opened: this session may not run `gh`; the orchestrator opens it)
See `docs/handover/signup-poster-s5b1-body.md`; both PR-body checks exit 0 on it.

## Left / next
- Open the PR from the body file; confirm checks per job on GitHub.
- INVENTORY.md not written (owner run prompt: no INVENTORY extras); coverage count therefore not reported.
- Note: the poster CSS only applies when `VITE_ENABLE_GIG_POSTER=true` too (`data-look="poster"` comes from the gig-poster flag) -- pre-existing, same as S5a.
- tsc run on f228745: 0 errors in branch files (npm run typecheck).
