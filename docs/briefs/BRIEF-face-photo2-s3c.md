# BRIEF face-photo2 s3c: fix review BLOCK on PR #3366

Size: 2 files, 30 lines
Branch: claude/face-photo2-s3 (continue it; do NOT open a new PR).
Review: branch claude/review-3366-r2, docs/review/3366-r2.md.
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8

## Deliverables (flags.facePhoto2 only)
1. `PersonFlow.tsx:568`: no raw ellipsis character; write it as … (CI unit-shard 1/4).
2. While a zoomed photo uploads, the organiser step heading and Continue stay hidden until the upload ends or fails. One test.

Run the whole vitest suite's repo guard tests (organiser and dancer-app folders) before the last push.
