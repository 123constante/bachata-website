# BRIEF: independent review r1 of PR 3351 at head 0a28b91 (face-photo2 s0: frame function + switch)
Brief-version: 2
Branch: claude/review-3351-r1
Lane: careful. Repo 123constante/bachata-website. One PR. Review lane, read-only on code. Context cap 30%.
Size: 1 files, 40 lines
Design: none (no screen change)

## Goal
Review PR 123constante/bachata-website#3351 at head 0a28b910ce50e575b40e6ceaf4f6c4db31109912. New src/lib/faceFrame.ts decides ok / zoom / refused for photo uploads. No callers yet. Spec: docs/briefs/BRIEF-face-photo2-s0.md on branch brief/face-photo2-s0.

## What main lacks
- Review file for PR 3351 -- grep: review3351r1marker

## Files
- docs/review/3351-r1.md (new)

## What to build
1. git diff origin/main...origin/claude/face-photo2-s0 against the spec: every rule, number and boundary.
2. Check: (1) frameFacePhoto never throws, 8s timeout gives unchecked, no unhandled rejection or leaked bitmap; (2) coordinate conversion from centre/top square back to original pixels; zoom square always inside the image; (3) checkFacePhoto behaviour unchanged by the facePhoto.ts export change; (4) error reports carry fixed tags only; (5) no new import pulls MediaPipe into the first-load chunk; (6) scripts/flag-expiry.json date is at most release + 14 days and check-flag-expiry passes.
3. Judge the builder's judgement calls listed in docs/handover/face-photo2-s0.md.
4. Run only: npx vitest run src/lib/__tests__ -t face ; node scripts/check-flag-expiry.mjs

## Do NOT touch
Any file except the review file. Never merge, approve or apply.

## Done when
Write the review file named under Files. First line MUST name "PR #3351" and "head 0a28b91". Then exactly one "## Verdict: PASS | PASS WITH NITS | BLOCK" and "## Hard-tier: PASS|FAIL", findings with file:line, then Verified / Not verified. One-line headings only. Commit subject ends "[worker-done <ticket>]". Push only claude/review-3351-r1. Stop after the push and report.
