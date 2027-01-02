# Handover: one link per person, the screens (2027-01-02)

Branch `claude/one-link-draw`, PR #4045, ticket dt_6d0e01885018. Brief: branch brief/one-link-web.

## Done
- All screens of the brief are built and tested: People waiting, `/claim/person/:token`, undo with `?link=1`. Inventory 26 of 28; the other 2 are emails.
- PR text, ready to paste: `docs/handover/one-link-pr-body.md`.

## Open
- The PR body on GitHub is not updated: the worker may not call the GitHub API.
- PR checks, the preview URL and the e2e, build and bundle-budget steps were not read or run here.
- One real link, end to end, on the live site: make, open on a phone, claim, undo.

## Next
1. Paste the PR text and add the preview URL.
2. Read the PR checks and fix anything this branch caused.
3. An independent deep review (sign-in and saves), then the owner's phone check.
