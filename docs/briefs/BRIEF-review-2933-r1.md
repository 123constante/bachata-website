# BRIEF: independent review of PR #2933 (held ratings and welcome redirect)

Brief-version: 2
Size: 1 files, 100 lines

Review `origin/claude/dancer-held-ratings-s3` at head 9ddf1bf903689c564c585321512fb00cf15b7863 against main.
Spec: branch brief/dancer-held-ratings-s3, docs/briefs/BRIEF-dancer-held-ratings-s3.md. Do not trust the PR text.

## What main lacks
- extends: no independent review of PR #2933 exists yet. -- #2933

## Files
docs/review/2933-r1.md on your own branch. Change no code.

## Check at least
- Switch off: no storage read, no profile query, no RPC, welcome flow identical to main.
- Held ratings: no double send (StrictMode, re-render, focus refetch, two tabs), no retry loop, nothing sent for
  another user or in view-only mode, profile completing mid-visit still sends, a newer tap during a send survives,
  refused vs temporary error codes match the spec, broken or blocked storage never throws, sign-out clears the key.
- Welcome redirect: a dancer partway through setup is never thrown out mid-step (profile refetch after each save
  must not trigger it), no redirect loop with Home, ?step=bio and photo return still work, funnel counter unchanged.
- Shell: the added import does not pull heavy code into first load; dancer-area isolation check passes.
- Tests really fail if the behaviour is removed. Run the touched tests and typecheck.
