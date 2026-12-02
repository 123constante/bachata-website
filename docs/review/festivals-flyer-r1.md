# Review: PR #2710, /festivals cards and small flyer (read-only, quick pass)

Reviewer: independent helper agent (cavecrew-reviewer, read-only, nothing run). Reviewed head `62656386a` of `claude/festivals-flyer` against `main`. Files: `src/pages/FestivalHub.tsx`, `src/lib/featureFlags.ts`. No product code changed by this review.

## Verdict: PASS

JSX nesting balances in the card header and flyer block. `useState` is imported. The `onError` fallback swaps a broken poster for the initial tile. The placeholder star uses `String.fromCharCode(9733)`. `StaggerItem` takes `className`. `festivalCardFlyer` defaults off (`VITE_FESTIVAL_CARD_FLYER === 'true'`). No unused imports after the confetti removal. Not run: tsc and tests (blocked on this PC); CI covers them.

An earlier pass at head `c15f0d8a8` found three risks (raw star glyph, no img fallback, StaggerItem not stretching); all three are fixed in this head.
