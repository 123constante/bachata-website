# Handover: sign-up poster S4d (drafts per step) [dt_6d6e05e3ea7b]

- Branch: `claude/signup-poster-s4d-drafts` (from origin/main ed4fc43). Code commit: 5dfdadb. typecheck 0 errors at that sha (re-run after the review fix).
- PR: NOT opened. The routine forbids `gh api`, and gh porcelain is refused in this environment. Owner or orchestrator: open it from https://github.com/123constante/bachata-website/pull/new/claude/signup-poster-s4d-drafts and paste the body below (both PR-body checks exit 0 on it).
- Preview URL: not retrieved (api.vercel.com is blocked by the worker's network policy). Vercel builds the branch on push.
- PR checks per job: not observable from here (no gh). Local: vitest green, typecheck 0, dancer-area-isolation, flag-expiry, knip, mojibake OK. The 6 red lint links are the same on main (listed in the body).
- Code review (one round, saves screen): 2 findings. (1) Bio Skip keeps the draft: not changed, because the brief requires it (items 4 and 6). (2) A stale draft could overwrite newer saved data: fixed with a saved-value fingerprint per draft, with a test.
- Inventory: 14/14 fields hold a draft (photo excluded). Not committed, as the brief says. GAP: admin repo editors not inspected; covered by the stale rule.

## Fix round (dt_9cb9c99df40c)
- Sign-out now removes every `da-poster-draft:` key (personScopedStorage session prefix; test seeds one and fails without it).
- Reload mid-flow with an unsaved bio draft plus the in-flow mark resumes on the bio step, not photo or Done (test fails without it; no mark = unchanged; flag OFF unchanged).
- Checks: both test files green (32), tsc clean, dancer-area-isolation OK, knip 565/565, eslint on touched files same 13 errors as before the fix. Not run: full `npm run lint` chain and the /code-review round (tiny fix); no browser walk.

## PR body
Sign-up redesign S4d: in the poster sign-up (`flags.dancerSignupPoster`), an answer that has been typed or picked but not saved now survives a failed save, offline, a reload, Back, and a trip to another screen in the same tab. With the flag OFF nothing changes, and a test proves no draft key is read or written.

## What changed
- `posterDraft.ts` (new): read, write and clear one draft per step in sessionStorage, keyed `da-poster-draft:<userId>:<step>`. Blocked, full or corrupt storage never throws. No user id means no draft. A stored value of the wrong shape is ignored.
- Each draft also stores the saved value it was typed over. If that saved value changes later (for example, another screen saves it), the draft counts as stale and is ignored, so an old draft never overwrites newer data. This came from the code review.
- Every answer step uses a draft: roles, name, city (typed search and picked city), lead, styles, years, partner (yes/no and the sheet fields), and bio plus link. The photo step has no draft.
- When a draft exists it wins over the saved value. A step's draft is cleared only when that step's save succeeds. Bio "Skip" keeps the draft, as the brief asks, and `?step=bio` reads the same draft.
- Roles: a restored draft is not overwritten by the stored-intent read that finishes later, and a failed intent read still never writes the intent back.
- Inventory coverage: 14/14 fields that hold an unsaved answer now keep a draft. Photo is excluded, as the brief says.

## Verified on real data
- Shapes surveyed: read-only counts on prod `dancer_profiles` and `dancing_role_details`: 338 profiles; 68 with no first name, 56 with no city, 27 with a bio (longest 648 characters); 274 of 337 with no styles (most is 9) and 274 with no start year; partner is 9 yes, 328 no, 0 null; at most 3 partner goals. Even the largest draft is a few KB, far below the sessionStorage limit.
- Checks run: `tests/client/onboardingPosterDrafts.test.tsx` (18 tests) covering the brief's failure list: a save that throws, offline, reload on every step that has an answer, Back after an error, blocked getItem and setItem, corrupt JSON and wrong shapes, a second account in the same tab, the draft gone after a good save (Back then shows the saved value), a stale draft, and flag OFF never touching a draft key. Also green: all onboarding and dancer-app vitest suites (2613 tests); `npm run typecheck` with 0 errors in touched files; check:dancer-area-isolation, check:flag-expiry, check-knip (565/565 baseline), check:mojibake. In `npm run lint`, 6 links are red: check:onboarding-write-doors, check:no-social-word, lint:architecture, check:rpc-typing, check:wallclock-brand and check:journey-grid. All 6 fail the same way on origin/main ed4fc43, and none of them names a file this PR touches.
- NOT verified: a sign-in on a real device. The Vercel preview URL is missing because api.vercel.com is blocked by the worker's network policy.

## Phone QA
- Sizes checked: 390x844 not walked in a browser. There is no visual change in this slice: no markup, class or copy changed. The only new behaviour is sessionStorage.
- Walked: none in a browser. The flows were covered by jsdom tests: name, city, lead, styles, years, partner sheet, bio, `?step=bio`, and reload on each.
- Not verified: a browser walk at 390x844 with a signed-in poster account (no auth harness for the worker), and Safari private mode (storage blocked is covered only by the unit test).

Brief: brief/signup-poster-s4d-drafts (sha 026100cb). The diff is about 470 lines against the brief's ~280; the new test file accounts for about 300 of them.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEThk5NiXiPjSY6X61
