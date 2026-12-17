# P491 S3: round bordered back arrow on dancer sign-up

Branch: claude/p491-back-arrow

Size: 2 files, 20 lines

Look only. No switch, no behaviour change. Owner approved the mockup 2026-12-17.
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc

## Inventory first
Before editing, write INVENTORY.md in your scratch directory (do not commit it): every state and option of
the sign-up back button (shown, hidden on question 1, pressed, focus, photo busy), from the admin app (none
expected), the current Website and the public page, each with file:line, GAPs listed, ending with a coverage
count. Put that count in the PR body.

## Files (only these)
1. `src/modules/dancer-app/screens/onboarding/PosterFrame.tsx`
2. `src/modules/dancer-app/screens/onboarding/posterSignup.css`

## Change
In `PosterFrame.tsx`, replace the `&lsaquo;` text inside the `.poster-signup-back` button with this icon
(JSX attribute names). Keep the button's type, className, data-testid, aria-label and onClick.

```tsx
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
```

In `posterSignup.css`, `.poster-signup-back` must end up as exactly:

- display flex, centred both ways; `width: 44px; height: 44px; flex: none; padding: 0; margin: 0;`
- `border: 2px solid #151311; border-radius: 999px; background: #fffaf0; box-shadow: 3px 3px 0 #151311;`
- `color: var(--b-ink); cursor: pointer;`
- `.poster-signup-back svg { width: 22px; height: 22px; }` (same `.dancer-app[data-look="poster"]` prefix)

Remove the old `margin-left: -10px`, `font-size`, `font-weight`, `line-height` declarations, and delete the
later one-line `.poster-signup-back { font-family: Arial ... }` override. Add a visible focus style:
`.poster-signup-back:focus-visible { box-shadow: 3px 3px 0 #151311, 0 0 0 3px #fde3dd; }`.

Do not touch any other rule. PR #3459 edits other rules in the same CSS file.

## Done
- Existing tests under `onboarding/__tests__` pass; `npm run lint` and tsc pass.
- PR body follows the template. Say it is look only and undo = revert.
