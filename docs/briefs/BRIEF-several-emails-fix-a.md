# BRIEF: several emails, look fixes A (add / change / join / tickets screens)

Repo: 123constante/bachata-website. Work branch from fresh origin/main. Never run `gh api`.
Size: 4 files, 60 lines
Look-only fixes behind the existing switch `VITE_ENABLE_SEVERAL_EMAILS` (off). No new switch. No behaviour, data or copy change beyond the list.
Edit only these files (plus their existing unit tests if an assertion changes):
`src/components/account/AddEmail.tsx`, `src/components/account/ChangeMain.tsx`, `src/components/account/JoinViews.tsx`, `src/modules/dancer-app/screens/tickets/TicketsEmailEntry.tsx`.
Do not edit `src/index.css`. Do not edit `SignInEmails.tsx` (another worker owns it). Line numbers are from origin/main 681922751.

1. JoinViews.tsx:54, back button: the content below sits 24px lower than the mockup. Keep a 44px tap area but let it take only 18px of layout height (for example an 18px box with the button overflowing it, or negative margins).
2. AddEmail.tsx:449, Added screen: the sentence `{mainLabel} or {newLabel}` must list the main email first. Check which value holds the main email and put it first.
3. AddEmail.tsx:384, AddRefused: hide the "6-digit code" line whenever there is any problem (condition `!problem`).
4. Line height: the global `p { leading-relaxed }` in index.css beats the feature's 1.4. Put `leading-[1.4]` on the feature's `p` elements in AddEmail, JoinViews and ChangeMain.
5. TicketsEmailEntry.tsx:62, the "Have tickets under another email?" link: centred, full width, min height 44px, 13px, muted colour, underlined.

Unchanged on purpose: the gold focus ring on inputs stays.

## Done
`npx tsc --noEmit` and the unit tests for the touched files pass. Open one PR titled "fix(several-emails): look fixes, add/change/join/tickets screens". PR body: one line per fix.
