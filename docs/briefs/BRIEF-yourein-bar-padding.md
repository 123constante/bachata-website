# P381: "You're in" bottom bar text flush to screen edges

Repo: Website. Base: origin/main. Branch: claude/yourein-bar-padding.
Look-only fix. No flag. One file.

## Cause
`src/modules/dancer-app/screens/onboarding/neon/YoureIn.tsx`: the element with
`data-testid="youre-in-bar"` has inline `padding: '16px 0 0'`, which overrides
the `.peekbar` side and bottom padding (`16px 22px 28px`).

## Change
On that element only, set `style={{ marginTop: 'auto', padding: '16px 22px 28px' }}`.
Change nothing else. Do not edit `.peekbar` CSS (lockedMode.tsx also uses it).

## Done when
- Diff is that one line.
- `npx vitest run src/modules/dancer-app/screens/onboarding` passes.

Never merge, approve or apply. Push, open the PR, stop and report.

Size: 1 files, 1 lines
