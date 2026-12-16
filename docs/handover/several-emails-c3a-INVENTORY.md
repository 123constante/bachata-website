# several-emails C3a INVENTORY: brief "Screens" vs AddEmail.tsx

Source of truth: `AddEmail.tsx` (classes) and `SignInEmails.test.tsx` (strings). No browser walk was possible, so "Match" = matches the brief in code; visual check is under Not verified.

| # | Element / string / style | Brief | Built | Match |
|---|---|---|---|---|
| 1 | Container | full screen, fixed, Radix Dialog, focus trap | `Dialog.Content` fixed inset-0, z-80 | yes |
| 2 | Theme | variables only (org-theme: page #0f0d0b etc.) | `org-theme` class + var(--bg/--fg/--mut/--card2/--line-strong/--danger/--btn/--btnfg) | yes |
| 3 | Frame | padding 12px 16px, column, gap 12, line-height 1.4 | px-16 py-12 flex-col gap-12 leading-[1.4] | yes |
| 4 | h1 | 22px, 800, left | text-[22px] font-extrabold | yes |
| 5 | Close | 44x44, radius 12, fill, "&#10005;" 18px, aria-label Close | same, bg card2 | yes |
| 6 | Input | email, label "Your other email", placeholder, min-h 44, full, r12, 1px border, 0 12px, 16px, autofocus | same; border var(--line-strong), error var(--danger) | yes |
| 7 | Solid button | min-h 44, full, r12, 0 16px, 14px 600, no border, disabled card2/mut | same | yes |
| 8 | Error line | role=alert 13px danger | same | yes |
| 9 | Notes | 13px muted | same | yes |
| 10 | Text link | min-h 44, no border, 13px muted, underline | same | yes |
| 11 | A title / lead (15px) / button | "Add another email" / "We'll send a 6-digit code to that email." / "Send code" | same; lead hidden on send failure | yes |
| 12 | A empty-state note + disabled | "Type the email you want to add." | same | yes |
| 13 | A sending | "Sending..." disabled, one call | same, tested | yes |
| 14 | A errors (7 codes) | strings per brief | same strings, table-tested | yes |
| 15 | B title / lead | "Enter the code" / "We sent a code to {mask}. It works for 15 minutes." | same | yes |
| 16 | B digits | 6 cols gap 8, h52, 22px 700, r12, labels Digit N, numeric, one-time-code, paste, Backspace | same | yes |
| 17 | B button / link | "Check code" disabled under 6, no auto-submit / "Change email" keeps email | same | yes |
| 18 | B wrong_code / run out / network | strings, red borders, digits kept, buttons | same, table-tested | yes |
| 19 | C Added | "Email added", "You can now sign in with {new} or {main}.", notice line, Done | same (`distinctMasks`) | yes |
| 20 | D Fallback | title, "We couldn't add that email. Nothing changed.", Done | same | yes |
| 21 | Close / disabled behaviour | back to list, refetch after C / on disabled | same | yes |

21 of 21 rows match in code. Visible differences known: none found; not looked at in a browser.
Note: the "page" colour on the Dialog is `var(--bg)` from `.org-theme`; the global Dialog primitive is not used (calendar exclusion untouched).
