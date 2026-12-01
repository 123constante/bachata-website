Branch: claude/gig-poster-fix-mypage
Size: 2 files, 30 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster live fix B, review round 1 fixes (PR #2662)

PR #2662 is open on this branch (My page in the poster paper look). Independent review PASS with one risk and one nit, both in posterPage.css. Fix them on THIS branch (check it out, pull, commit on top; never force-push). The look is LIVE for everyone, so keep the change small.
Design: approved round-2 poster design https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw ; everything except the two items below must look exactly as it does now.

## Files
- `src/modules/dancer-app/screens/page/posterPage.css`
- `src/modules/dancer-app/screens/page/__tests__/posterPage.test.tsx`

## Fix
1. RISK, pill border leaks (posterPage.css ~l42-43): `.page-poster-state a, .page-poster-state button` also hits the links/buttons nested inside `<NoProfileWayOut />` and `<MessageUsLink />`, so the way-out rows get a pill border. Scope the rule to the error state's OWN direct actions only: the "Try again" button and the MessageUsLink. Check what `Card` renders (src/modules/dancer-app/ui or wherever `Card` is imported from in PageScreen.tsx): if children sit directly under the Card element, use child selectors `.page-poster-state > a, .page-poster-state > button`; if Card wraps children in an inner element, put the `>` after that inner element instead. NoProfileWayOut rows must keep their own look (no pill border).
2. NIT, views detail not muted (~l68): `.page-poster-views span { color: ink }` has higher specificity and beats `[data-testid="page-views-detail"] { color: mute }`. Change the detail rule selector to `.dancer-app[data-look="poster"] .page-poster-views [data-testid="page-views-detail"]` so the mute wins.
3. Tests: add one test that renders the no_profile error state and asserts the way-out rows are not matched by the pill rule (e.g. check the rule's selector text in the CSS file contains `> a` / `> button` and not the bare descendant form), and one asserting the detail selector is scoped under `.page-poster-views`. Keep existing tests green.
4. Update the PR #2662 body: add a "Review r1 fixes" line. No new PR. Add NO file under docs/.

## Do not touch
PageScreen.tsx, DancerAppShell.tsx, gigPoster.css, home/*, me/*, nights/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npx vitest run src/modules/dancer-app/screens/page` green (paste in PR body); `npm run check:mojibake` clean; pushed to claude/gig-poster-fix-mypage; last commit subject carries `[worker-done <ticket>]`.
