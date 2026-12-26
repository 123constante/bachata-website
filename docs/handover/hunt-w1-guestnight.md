# hunt-w1-guestnight (P738 B23)

Done: the guest list card reads, joins and follows live the night on screen, and names its date. Brief followed in full.
tsc -p tsconfig.app.json: 0 errors in branch files (the root tsconfig checks nothing: it has `files: []`).
Left for the owner: a cancelled night, and a night in the hours just after it ends, still show the form; the server refuses with a clear message. Hiding the form there was outside the approved visible change.
tsc run on 10996b6: 0 errors in branch files.
PR NOT OPENED: `gh pr create` is refused in the cloud sandbox and the ticket forbids `gh api`. Open it from this branch with the text in `hunt-w1-guestnight-pr.md` (both PR body checks pass on it). Next: open the PR, add the preview URL, wait for CI.
