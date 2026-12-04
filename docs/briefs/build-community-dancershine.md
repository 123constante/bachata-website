Branch: claude/community-dancershine
Size: 3 files, ~40 lines
Brief-version: 1
Model: sonnet

# Meet the Community: celebrate dancer-only people (orange Dancer, name shimmer), other role words cream

Design: the owner-approved mockup `docs/design/community-rolecolour-mockup.html.md`, option C plus shimmer (owner click "build this" 2026-12-04). Look-only change, flag communityPage already ON. Base: main (PRs #2838, #2839 merged). Photo circle and ring must NOT change. Do NOT touch anything else.

## Step 0: inventory first (before any code)
Write `INVENTORY-community-dancershine.md` in the branch root (NOT `INVENTORY.md`, which belongs to main). List every place that styles the role line or the name: `.cm-rl`, `.cm-rl-dancer`, `.cm-nm` in `src/modules/community-page/community.css` (lines ~70-73), `Cell` in `CommunityPage.tsx` (~line 96-107), the tests naming them. Mark CHANGE / KEEP. End with a coverage count: "N of N rows built". Delete before the last commit; paste into the PR body.

## What changes (exact values from the mockup)
1. Role words. `.cm-rl` colour changes from `#FFA600` to cream `#E9DFC6` (var(--cream) if it is defined in this file, else the literal). `.cm-rl-dancer` becomes orange `#FFA600`; remove the `!important` and the grey `#8F8678`. Result: a dancer-only cell shows orange `Dancer`; anyone with DJ / Teacher / Organiser shows only those words, in cream. Text rules unchanged (10px, 700, letter-spacing .06em, uppercase).
2. Name shimmer on dancer-only cells only. In `Cell`, the name span gets class `cm-nm cm-nm-dancer` when `line.dancerOnly`, else `cm-nm`. CSS (outside the motion block, a static look that is plain cream text if animation is off):
```
.cm-nm-dancer { background: linear-gradient(100deg, var(--cream) 40%, #fff 50%, var(--cream) 60%) 0 0 / 250% 100%; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; }
```
   Inside the existing `@media (prefers-reduced-motion: no-preference)` block add:
```
.cm-card.is-visible .cm-nm-dancer { animation: cmNameShim 5s ease-in-out infinite; }
.cm-card:nth-child(3n+2).is-visible .cm-nm-dancer { animation-delay: -1.7s; }
.cm-card:nth-child(3n).is-visible .cm-nm-dancer { animation-delay: -3.3s; }
```
   and add `@keyframes cmNameShim { 0%, 55% { background-position: 100% 0; } 100% { background-position: 0 0; } }` (next to the other keyframes, same naming style). The shimmer runs only for cells on screen (`.is-visible` is already set by the existing IntersectionObserver). Keep the existing `.cm-nm` line-clamp rules. The name must still read cream when reduced motion is on.
3. Keep: aria-label (name + non-dancer roles, no "Dancer", no city), roleLine / roleText, the strip, the ring, everything else.

## Tests (edit `src/modules/community-page/__tests__/communityPage.test.tsx` only)
- A dancer-only cell: role span has class `cm-rl-dancer` and text `Dancer`; the name span has class `cm-nm-dancer`.
- A multi-role cell: role span has no `cm-rl-dancer`; name span has no `cm-nm-dancer`; the word Dancer never appears.
- aria-label unchanged (no "Dancer", no city). Keep every other Community and Dancers test green.

## Files (max 3)
`community.css`, `CommunityPage.tsx`, `__tests__/communityPage.test.tsx`.

## Rules
px font sizes only (phone root 13.5px); HTML entities in JSX; files over 2 KB through safe-edit / safe-write; no migration, no RPC change, no other file.

## Finish
`npm run test:unit` (community + Dancers tests), `npm run lint`, `npm run pre-ship`. Push, open ONE PR "feat(community): celebrate dancer-only people (orange Dancer, name shimmer), other roles cream". PR body: "Verified on real data" with an honest "Not verified" (the 390x844 walk is done by the orchestrator on the Dell). Never merge.
