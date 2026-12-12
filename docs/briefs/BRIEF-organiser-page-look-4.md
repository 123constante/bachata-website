# BRIEF organiser page phone look 4: failed team title spacing

Size: 1 files, 2 lines.
Brief-version: 1
Branch: `claude/organiser-page-look` (PR #3067 is open for it; fetch and continue there). Do not open a second PR; do not merge.
Spec: `docs/design/organiser-look/spec.md` on branch `brief/organiser-page-look`, "Failed sections": title margin `28px 0 8px`.

## What main lacks
- extends: the failed team title rule, on the PR branch only -- src/pages/organiserPhoneLook.css

## Changes
In `src/pages/organiserPhoneLook.css`, rule `.org-look [data-testid='org-feed-error-team'] .org-title`: `margin: 16px 0 20px !important` becomes `margin: 28px 0 8px !important`. Nothing else.

## Done
Lint links green; push. Last commit subject must end with the done marker from the ticket.
