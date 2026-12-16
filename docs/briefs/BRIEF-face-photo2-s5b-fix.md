# BRIEF face-photo2 s5b fix: account-switch check must use the live session

Size: 3 files, 60 lines
Branch: claude/face-photo2-s5b (existing branch and PR #3389; add commits, do not open a new PR).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8
Review: docs/review/3389-r1.md on branch claude/review-3389-r1. It beats this text. No visible change.

## Problem
`AppChrome.tsx` mounts the sheet with `key={userId}`. On an account switch or sign-out the old sheet is
unmounted and never re-renders, so `currentUserRef` keeps the old id, the check in `OldPhotoSheet.tsx`
passes and `saveNewAvatar` writes the photo to whoever is signed in now.

## Deliverables
1. In `save`, after the upload and right before `saveNewAvatar`, read the live session from the auth
   client (`supabase.auth.getSession()`, not a ref, prop or hook value). Save only if its user id equals
   `userId`. A missing session or an error reading it saves nothing. Remove `currentUserRef` if unused.
2. When the save is skipped, the sheet must never stay busy: close it if it is still mounted.
3. Tests that model the real app: the old sheet is UNMOUNTED (key change, and sign-out) while the upload
   is pending and the live session is another user or none: no save call. They must FAIL on a60862b6d.
   Replace the current account-switch test, which only re-renders the same sheet.
