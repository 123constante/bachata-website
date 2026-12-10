# Brief: Weekend poster PR2, fix round 1 (four defects found by review and the phone walk)
Brief-version: 1
Branch: claude/weekend-poster-pr2-poster
Lane: normal. Repo 123constante/bachata-website. SAME PR (#2994). No new PR.
Size: 4 files, about 160 lines

## Goal
PR #2994 (poster look for `/bachata-this-weekend-london`, behind `flags.weekendPoster`, off) passed
its checks, but the independent review and the 390x844 walk found four defects. Fix exactly these
four on the existing branch. Nothing else changes. The flag-OFF page must stay byte-for-byte as it is.

Design reference (owner-approved mockup): `docs/briefs/weekend-poster-mockup-ref.md` on branch
`brief/weekend-poster-pr2-poster`. The mockup wins over the first brief wherever they differ.

## Step 0: continue the existing branch (do NOT start from main)
The branch already exists on origin and holds the whole poster build. Your prompt says "create it
from main if it does not exist": it exists, so do this instead:

    git fetch origin claude/weekend-poster-pr2-poster
    git checkout -B claude/weekend-poster-pr2-poster FETCH_HEAD
    git log -1 --format=%H     # must print 0e968420689091c84ad63d03bf93b5cdede45e84

If the sha differs, stop and say so in your report; do not guess. Never reset the branch to main,
never force-push, never rebase. Add new commits on top. PR #2994 picks them up by itself.

Read the files first:

    git show HEAD:src/pages/seo/BachataWeekendPoster.tsx
    git show HEAD:src/pages/seo/weekendPosterCss.ts
    git show HEAD:src/pages/seo/weekendFaq.ts
    git show HEAD:tests/ssr/weekendPosterSsr.test.tsx
    git fetch origin brief/weekend-poster-pr2-poster
    git show FETCH_HEAD:docs/briefs/weekend-poster-mockup-ref.md     # the mockup (CSS + script)

## The four fixes

### A. Start time is hidden from screen readers on rows with no flyer
In `Row`, the time inside `.tile` is always `aria-hidden="true"`, and the second copy
(`<div className="time">`) is `display:none` unless the row shows a flyer image. So a row with no
flyer, or a flyer that failed to load, never announces its start time.

Fix: the tile time is hidden from screen readers ONLY while the image shows:

    <span aria-hidden={showImg ? 'true' : undefined}>{time}</span>

`showImg` starts as `flyer` on both server and client, so the first client render still matches the
server markup. No other change to the row. Each row must announce its time exactly once.

Tests: a no-flyer row has no `aria-hidden` on the tile time; a flyer row has it and has a `.time`
block; after the image errors (existing `onError` test) the tile time has no `aria-hidden`.

### B. Whole-weekend-empty message: wrong text sizes
`<p className="allnone">` has no font size of its own, so the site's base `p` rule (about 12px on
phones) shrinks the plain words, while `.wkp .allnone span{font-size:17px}` also catches the
`<span>` wrappers round the weekday links and makes those 17px. Result on the phone: small words,
big links, in one sentence.

Fix in `weekendPosterCss.ts`, exact values:

    .wkp .allnone{margin:30px 16px 10px;padding:20px 0;border-top:3px solid #fff;border-bottom:1px solid var(--line);font-size:15px;line-height:1.5;max-width:none;color:var(--txt)}
    .wkp .allnone>span:first-child{color:#ddd;font-size:17px}

(the second line replaces `.wkp .allnone span{...}`). Only the headline "Nothing listed for this
weekend yet." is 17px `#ddd`; every other word and link in that paragraph is 15px.

Same class of bug, same fix: add `line-height:1.5` to `.wkp .none` and to `.wkp .faq p`, and
`line-height:1.3` to `.wkp .kick`, so no poster paragraph inherits the site's base `p` line height.
Do not change any other value on those rules.

Test: the CSS string contains the two exact rules above and no longer contains `.wkp .allnone span{`.

### C. FAQ points at the day bar when there is no day bar
When the whole weekend is empty the day bar is not rendered, but the first FAQ answer still says
"Use the day bar to jump between the days it lists." in the visible text AND in the FAQPage
JSON-LD. Project rule: no copy that points at a control that is not on screen.

Fix in `src/pages/seo/weekendFaq.ts` (you MAY edit this file in this round; keep the one-array
rule: visible text and JSON-LD always come from the same list):

- keep `WEEKEND_FAQS` exactly as it is (same four entries, same words);
- add `export function weekendFaqs(hasDayBar: boolean)`: returns `WEEKEND_FAQS` when `true`;
  when `false` returns the same four entries with ONLY the first answer changed to
  `'This page covers the weekend.'`;
- change `buildWeekendFaqJsonLd` to take the list: `buildWeekendFaqJsonLd(faqs = WEEKEND_FAQS)`.
  The default keeps the existing test in `src/pages/seo/__tests__/BachataWeekend.test.ts` green;
  do not edit that test.

In `BachataWeekendPoster.tsx`: `const faqs = weekendFaqs(total > 0);` and use `faqs` for BOTH the
`<details>` list and `buildWeekendFaqJsonLd(faqs)`.

Tests: empty weekend: page text does not contain "day bar", the JSON-LD script text does not
contain "day bar", exactly one FAQPage, four questions; weekend with events: both still contain
"Use the day bar".

### D. Tapped day does not take the highlight (mockup does)
In the mockup the highlighted tab in the day bar follows the day you tapped and the day you have
scrolled to (see `mark()` and the `IntersectionObserver` at the end of the mockup script). The
build keeps the first day highlighted for ever. The first brief said "CSS-only, no scroll-spy":
that was wrong; the mockup wins.

Fix, in `BachataWeekendPoster.tsx`:

- state `const [on, setOn] = useState<string | null>(null);` (`null` on the server and on the
  first client render, so the server markup does not change and there is no hydration warning);
- `<div className={on ? 'days moved' : 'days'}>`; each tab
  `<a className={on === id ? 'on' : undefined} onClick={() => setOn(id)} ...>` where `id` is the
  same `anchor(d.key)` the `href` uses. Do NOT call `preventDefault`: the browser still jumps;
- in a `useEffect`, only when `'IntersectionObserver' in window`: observe every day `<section>`
  and call `setOn(section.id)` when one intersects. Use `rootMargin` like the mockup but with our
  real top chrome: top inset = site header height + day bar height + 8, bottom inset 60%:
  header height from `parseInt(getComputedStyle(document.documentElement).getPropertyValue('--app-header-h')) || 60`,
  bar height from the `nav.rail` element's `offsetHeight`. Disconnect on unmount. Re-create it when
  the list of day keys changes.

In `weekendPosterCss.ts` add these two exact rules straight after the existing
`.wkp .days a:first-child small,.wkp .days a.on small{...}` line:

    .wkp .days.moved a:first-child:not(.on){color:var(--dim);border-bottom-color:transparent}
    .wkp .days.moved a:first-child:not(.on) small{color:#777}

With JavaScript off nothing changes: the first day stays highlighted (existing rule).

Tests (same file, it is already jsdom): server markup has no `moved` and no `class="on"`; after a
click on the second tab, `.days` has class `moved`, only the second tab has class `on`, and the
tab's `href` is unchanged; with a stubbed `IntersectionObserver`, firing "intersecting" for the
third section moves `on` to the third tab; hydration still reports no recoverable error.

## Also (one small test, no code change)
Pin the flyer rule that is already built: flyers go to the first three rows, in day order, that
HAVE a cover. Add one case where the second row has no cover: images are rows 1, 3 and 4.

## Rules for this job
- Read this brief with `git fetch origin brief/weekend-poster-pr2-poster` then
  `git show FETCH_HEAD:docs/briefs/weekend-poster-pr2-fix1.md`. Never call `gh api` (it hangs).
- Existing source files over 2 KB go through `scripts/safe-edit.py` (the hook prints the exact
  line). HTML entities in JSX, never raw Unicode punctuation.
- No new dependencies, no network calls, no new files unless a test needs a tiny helper inside the
  existing test file.
- Push ONE early checkpoint commit once fixes A and B are in, then the final push.
- Run before the final push: `npx vitest run tests/ssr/weekendPosterSsr.test.tsx src/pages/seo/__tests__/BachataWeekend.test.ts`,
  `npx tsc --noEmit -p .` (0 errors in the files you touched), `npm run check:mojibake`.
- Leave the PR #2994 title and description alone; the orchestrator rewrites the body after the
  re-walk. Report in your final message: head sha, the four fixes each "done + test name", checks
  run, and an honest "Not verified".

## Do NOT touch
`src/pages/seo/BachataWeekend.tsx` (the flag-OFF page and the switch between the two),
`src/lib/featureFlags.ts`, `src/components/layout/GlobalLayout.tsx`, `app/routes/*`,
`src/pages/seo/__tests__/BachataWeekend.test.ts`, the calendar files listed as density-exempt in
`CLAUDE.md`, `supabase/**`, `.github/**`, `scripts/**`, `.env*`, `package.json`, lock files.
