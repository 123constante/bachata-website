# Extra date S4c fix 1: removed-date screen flashes the other night

Size: 3 files, 130 lines
Design: C:/Users/ecual/.claude/plans/specs/extra-date frame 39 (values repeated below)

Branch: claude/extra-date-s4c-banner (PR #3180), head e2136feecd55e710b504c1681f5f1136576995cf. Flag `organiserExtraDate`. With the flag off nothing may change.

Read the review first: `git fetch origin claude/review-3180-r1` then `git show FETCH_HEAD:docs/review/3180-r1.md`.

## B1 (blocker)
In `BentoPage.tsx`, `removed.pending` only drives the tile shimmer. Hero title, banners, cancelled and finished night cards, sticky bar, going box, how-to-pay and ticket sheet still show the other night while the date check is pending. Derive the render state once (pending means `'loading'`) so every `state === 'ready'` gate waits.

## N1 (test)
Add a `BentoPage` render test: `useEventPage` mocked ready with a different night, the rpc pending: no other-night title, sticky bar or night card. It must fail on e2136feec; say so in the handover with the run you did.

## N2, N3 (match frame 39)
- `h1`: `letterSpacing: 'normal'` (a global `h1` rule tightens it).
- The removed-date screen passes no `hero` to `GlobalLayout`, so the banner sits right under the pinned breadcrumb row, not below an empty hero.
- The dark colour `rgb(23, 17, 14)` covers the whole screen (a fixed backdrop, as the error state does), with no gradient around a box, and the page does not scroll (no `minHeight: 100dvh` under the header).
- Frame values: padding 10px 16px 20px; banner 15px/600, line 20.25px, radius 12px, padding 10px 12px, margin 0 0 12px; title 23px/700, line 31.05px, margin 6px 0 12px; button 52px high, radius 14px.

Leave N4.

Write docs/briefs/extra-date-s4c-fix1.handover.md: what was done, what was not verified.
