# BRIEF: review website PR #2962 r1 (organiser S2.1 shared states kit)

Size: 1 file, 100 lines

Independent read-only review (quick tier: new shared UI, no saves, nothing mounted). Repo 123constante/bachata-website, PR #2962, branch claude/organiser-s2-1-states-kit, head 377f8d10 (verify the full sha; if it moved, review the new head and say so). No edits to the PR branch, no gh writes. Write docs/review/2962-r1.md on your review branch. First line exactly: `# Review PR #2962 r1, head <full 40-char sha>`, then `## Verdict: PASS|PASS WITH NITS|FAIL`, and `Safe to merge: YES|NO`.

## Spec
Brief docs/briefs/BRIEF-organiser-s2-1-states-kit.md (branch brief/organiser-s2-1-states-kit) pastes the exact CSS and copy. The mockup is the spec: if the repo cannot see it, the brief's pasted values are the truth.

## Check
1. Every pasted CSS value is present in stateKit.css exactly (sk t/s/r/b/h/k sizes, pulse keyframes at 50% opacity .45, reduced-motion block, .state padding 90px 8px 0 and font sizes, .banner colours, .slow, .main, .ghost, focus outline #1b5fd0). Tokens only on `.org-state-kit`; every selector prefixed; no hex outside the css file; explicit px, no rem.
2. Copy exact and ASCII only: `Still loading. Your signal is slow.`, `Try again`, `No signal. Your text is kept.`, `We could not load this`, `Nothing was lost.`, `You cannot open this event`, `It is not on your organiser pages.`, `My events`. Roles: status for Loading and Slow, alert for the banner.
3. Layout shape counts per brief (list, event, form, hero, tiles); shapes aria-hidden.
4. `useSlowAfter`: true only after ms of continuous active; resets; timer cleared on unmount and on active flip; no state set after unmount.
5. Only the 5 listed files changed; States.tsx, Skeleton.tsx, Buttons.tsx, theme.css, ember.css untouched; nothing imports the kit except index.ts and the test; no flag, no dependency.
6. Tests: run `npx vitest run src/modules/organiser/ui` and `npx tsc --noEmit -p .` if node_modules available (say if not). Would the tests fail if a value drifted?
7. Dark theme: confirm the kit stays readable when rendered inside `.org-theme` (dark): its own background and colour are set.
8. PR body: has `## Verified`, `## Not verified`, `## Inventory` with coverage count `covered N of M, GAP K`; no secrets.
Findings with file:line; nits listed separately.
