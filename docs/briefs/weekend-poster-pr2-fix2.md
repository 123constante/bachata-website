# Brief: Weekend poster PR2, fix round 2 (lit tab after Back; intro line on an empty weekend)
Brief-version: 1
Branch: claude/weekend-poster-pr2-poster
Lane: normal. Repo 123constante/bachata-website. SAME PR (#2994). No new PR.
Size: 2 files, about 70 lines

## Goal
PR #2994 (poster look for `/bachata-this-weekend-london`, behind `flags.weekendPoster`, off) had
fix round 1 (A-D). The delta review and the 390x844 walk say A-D are right, and found ONE more
defect, plus one line of copy that breaks a project rule. Fix exactly these two on the existing
branch. Nothing else changes. The flag-OFF page must stay byte-for-byte as it is.

Design reference (owner-approved mockup): `docs/briefs/weekend-poster-mockup-ref.md` on branch
`brief/weekend-poster-pr2-poster`. Fix E matches the mockup (first tab lit at the top). Fix F
differs from the mockup's empty state on purpose (the project rule wins); no other look changes.

## Step 0: continue the existing branch (do NOT start from main)
The branch already exists on origin and holds the whole poster build. Your prompt says "create it
from main if it does not exist": it exists, so do this instead:

    git fetch origin claude/weekend-poster-pr2-poster
    git checkout -B claude/weekend-poster-pr2-poster FETCH_HEAD
    git log -1 --format=%H     # must print 32359e2144ec528b619d13e0986dc14949fc9cdc

If the sha differs, stop and say so in your report; do not guess. Never reset the branch to main,
never force-push, never rebase, never merge main in (the branch is 1 commit behind main on
purpose; that commit touches other files). Add new commits on top. PR #2994 picks them up itself.

Read the files first:

    git show HEAD:src/pages/seo/BachataWeekendPoster.tsx
    git show HEAD:tests/ssr/weekendPosterSsr.test.tsx

## The two fixes

### E. After Back to the top of the page the last tapped day stays lit
Steps on a phone: tap `Sun` in the day bar (page jumps to Sunday, `Sun` is lit), press the
browser Back button. The site's `ScrollToTop` puts the page at the very top in one instant jump,
but `Sun` stays lit although Friday is the day in front of the reader. The same happens after any
instant jump to the top (for example `window.scrollTo(0, 0)`).

Cause, `BachataWeekendPoster.tsx` observer callback (lines 119-127 at the head above): when no day
section is inside the band it does nothing (`if (last) setOn(last)`), so the old value stays.

Fix, inside that callback only. When NO day is in the band:

- if the FIRST day section starts below the band top, the reader is above the day list: call
  `setOn(null)`. With `on === null` the bar has no `moved` class, so the existing CSS lights the
  first tab again (same look as a fresh page);
- otherwise (the reader is below the last day, in the FAQ or the links) keep the lit tab as it is.

"Starts below the band top" means exactly:

    first.getBoundingClientRect().top > head + bar + 8

where `first` is the first `section.day` element of the wrapper and `head` and `bar` are the two
numbers the effect already computes for `rootMargin`. Read the rectangle inside the callback (at
event time), never once at effect start. Keep `const last = ...; if (last) setOn(last);` as the
first branch. Do not change `rootMargin`, the `inView` set, the tap handler, the `lit` guard or
the effect's dependency list. No scroll listener, no timer, no `hashchange` listener.

Why this is safe for the other paths (check them while you test, do not change them): a tap sets
`on` at once and the jump then puts the tapped day in the band; a slow scroll up from Saturday
passes Friday, which lights Friday before the list leaves the band; on a fresh page the first
callback finds no day in the band and the first day below it, and `setOn(null)` on `null` is a
no-op (no extra render, no hydration change).

Tests, in the existing `describe('fix D: ...')` block of `tests/ssr/weekendPosterSsr.test.tsx`,
with the stubbed `IntersectionObserver` already there (jsdom gives every element a zero
rectangle, so mock `getBoundingClientRect` on the first `section.day`):

1. back at the top: fire "intersecting" for the third section (third tab is on), mock the first
   section's `top` to `600`, fire "not intersecting" for the third section: no tab has class `on`
   and `.days` has no `moved` class;
2. below the last day: same start, first section's `top` mocked to `-2000`, fire "not
   intersecting" for the third section: the third tab is still `on`, `.days` still has `moved`;
3. the edge: `top` exactly `head + bar + 8` (in jsdom: 60 + 0 + 8 = 68, or whatever the test's
   `--app-header-h` gives) keeps the tab lit; one pixel more clears it;
4. after the reset in test 1, a tap on the second tab lights the second tab again.

Run the new tests against the code BEFORE your fix first: tests 1 and 3 (second half) must fail
there. Say so in your report.

### F. "Pick a day." on a weekend with nothing in it
The hero always shows `<p className="intro">Pick a day. Tap an event for details.</p>`. When the
whole weekend is empty there is no day bar and no event, so the line points at two things that
are not on screen (project rule: no copy that points at a control that is not on screen).

Fix: render that `<p className="intro">` only when `total > 0`. On an empty weekend the hero ends
after the `<h1>`; the "Nothing listed for this weekend yet." paragraph that follows says what the
reader can do. No CSS change, no new copy, no change to the FAQ texts.

Tests, same file: whole weekend empty: the page has no `.intro` element and its text does not
contain "Pick a day"; weekend with events: exactly one `.intro` with the exact text
`Pick a day. Tap an event for details.`; the existing hydration tests still report no
recoverable error for both shapes.

## Rules for this job
- Read this brief with `git fetch origin brief/weekend-poster-pr2-poster` then
  `git show FETCH_HEAD:docs/briefs/weekend-poster-pr2-fix2.md`. Never call `gh api` (it hangs).
- Existing source files over 2 KB go through `scripts/safe-edit.py` (the hook prints the exact
  line). HTML entities in JSX, never raw Unicode punctuation.
- No new dependencies, no network calls, no new files.
- Push ONE early checkpoint commit once fix E and its tests are in, then the final push. The last
  commit subject ends with the `[worker-done <ticket>]` marker from your prompt.
- Run before the final push: `npx vitest run tests/ssr/weekendPosterSsr.test.tsx src/pages/seo/__tests__/BachataWeekend.test.ts`,
  `npx tsc --noEmit -p .` (0 errors in the files you touched), `npm run check:mojibake`.
- Leave the PR #2994 title and description alone; the orchestrator rewrites the body after the
  re-walk. Report in your final message: head sha, each fix "done + test names", the
  fail-before-fix result, checks run, and an honest "Not verified".

## Do NOT touch
Everything except `src/pages/seo/BachataWeekendPoster.tsx` and `tests/ssr/weekendPosterSsr.test.tsx`.
In particular: `src/pages/seo/BachataWeekend.tsx` (the flag-OFF page and the switch between the
two), `src/pages/seo/weekendPosterCss.ts`, `src/pages/seo/weekendFaq.ts`, `src/lib/featureFlags.ts`,
`src/components/ScrollToTop.tsx`, `src/components/layout/GlobalLayout.tsx`, `app/routes/*`,
`src/pages/seo/__tests__/BachataWeekend.test.ts`, the calendar files listed as density-exempt in
`CLAUDE.md`, `supabase/**`, `.github/**`, `scripts/**`, `.env*`, `package.json`, lock files.
