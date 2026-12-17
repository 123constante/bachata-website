# BRIEF: several emails, look fixes B (remove sheet, "Added today")

Repo: 123constante/bachata-website. Work branch from fresh origin/main. Never run `gh api`.
Size: 4 files, 200 lines
Look-only fixes behind the existing switch `VITE_ENABLE_SEVERAL_EMAILS` (off). No new switch.
Edit only: `src/components/account/SignInEmails.tsx`, `src/lib/signinEmails.ts`, and their unit tests (`src/components/account/__tests__/SignInEmails.test.tsx`, plus a test for `addedLabel`). Do not change `src/modules/organiser/ui/SheetView.tsx` or `src/components/ui/dialog.tsx`. Do not edit other account components (another worker owns them).

## 1. Remove sheet must match the frozen mockup
Today it uses the organiser `SheetView` (SignInEmails.tsx, around line 216). Replace it in this feature only, at 390x844:
- Overlay rgba(0,0,0,.6), sheet bottom aligned, full width, background #1d1a15, radius 20px 20px 0 0, padding 16px 16px 28px, column, gap 12px. No drag handle, no divider.
- Header row, space-between, centred: h2 "Remove this email?" left aligned, 20px, weight 800, margin 0. Close button on the right: 44x44px, no border, radius 12px, background #231f19, colour #f6f1e7, the character &#10005; at 18px, aria-label "Close".
- Body p: 15px, line height 1.4: "<email> will stop opening this account. Your tickets and profile stay here."
- "Remove email": full width, min height 44px, radius 12px, 14px weight 600, no border, background #ff8a7a, colour #15120e.
- "Keep it": same size, border 1px #2e2922, transparent background, colour #f6f1e7.
- Error line (existing `failed` state) stays under the body text.
Keep all behaviour: role="dialog" with its title as accessible name, focus trapped and returned, Escape / overlay / X close it, none of them close it while `busy`, buttons disabled while busy, existing test ids (`settings-signin-email-remove-sheet`, `-confirm`, `-keep`, `-error`). Building on `@radix-ui/react-dialog` is fine. If the dialog is portalled, check the CSS variables still resolve.

## 2. "Added today"
`addedLabel` in signinEmails.ts (around line 56): when the joined date is the same Europe/London calendar day as now, return "Added today". Otherwise unchanged. Unreadable date still returns "Added". Unit test both sides of London midnight.

## 3. Line height
Put `leading-[1.4]` on the `p` elements in SignInEmails.tsx (global `p { leading-relaxed }` beats it). Do not edit index.css.

Unchanged on purpose: grey page palette; "Change main email" and hint lines stay after remove or join.

## Done
`npx tsc --noEmit` and the unit tests pass. Open one PR titled "fix(several-emails): remove sheet matches mockup, Added today". PR body: one line per fix.
