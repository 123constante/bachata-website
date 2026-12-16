# BRIEF face-photo2 s4b: fix review BLOCK on PR #3367

Size: 4 files, 200 lines
Branch: claude/face-photo2-s4 (continue it; do NOT open a new PR).
Review: branch claude/review-3367-r1, docs/review/3367-r1.md. Specs: branch brief/face-photo2-s2, docs/design/face-photo2/1-6. Specs beat the first brief.
Do NOT edit src/components/profile (another worker is in it).

## Deliverables (flags.facePhoto2 only; flag off must not change)
1. CI green: no raw ellipsis or curly apostrophe in the new test (dancerAppReviewFixes S8).
2. Back is locked (or does nothing) while "Saving" from the zoom screen; no second redirect. Offline: "Use this photo" looks and is disabled.
3. Refused state matches specs 3-6: reason plus one "Choose another photo" button; no crop, slider or Next.
4. Buttons inside the card; title as the spec 18px h3 inside the card (no second large page title).

Walk at 390x844 with stubbed upload; list every remaining difference per spec. Tests for 2 and 3.
