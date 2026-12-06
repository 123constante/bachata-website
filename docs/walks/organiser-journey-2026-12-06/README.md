# New-organiser journey walk, 2026-12-06 (log)

Who: walker account `ecualizado+walker@googlemail.com` ("ZZ Walker", London). Prod, bachatacalendar.co.uk, Chrome extension on the owner's PC.
Viewport note: the Chrome tab was desktop-width (874 px frame), NOT 390x844. Re-capture at 390x844 on the Dell/Acer for the audit.
Mode: report only. No code changed. Writes to prod: the test account's roles, dance info and a placeholder photo (blue "ZZ" image). No organiser page was created. No real organiser was claimed.
Owner decision (2026-12-06): invite wall must go; everybody welcome; a new organiser page goes live at once, ticket selling needs payout details first.

## Screenshot status
Only steps 12 to 21 below have saved screenshots (img/). Steps 1 to 11 were viewed during the walk but not saved: the account has since finished onboarding, so they need a fresh account to re-capture.

## Steps in order (what she sees, what is wrong)

| # | Step | What happened | Problem | Screenshot |
|---|------|---------------|---------|------------|
| 1 | `/organisers` "Join as an organiser" | Opens WhatsApp with a prefilled message | Manual, off-site, no self-serve | none |
| 2 | Sign-up step 1 | Dancer role pre-ticked | Organiser must un-tick Dancer | none |
| 3 | Sign-up | A dance role is required even for organisers | Organiser forced to pose as a dancer | none |
| 4 | Email code | Code is 8 digits | Longer than the usual 6 | none |
| 5 | After the code | Lands on `/app/welcome`, the dancer home (stamps, "Join London group") | No word "organiser" anywhere | none |
| 6 | `/account` | Role picker "WHO'S HITTING THE FLOOR?" shown again, Organiser unticked | Her earlier Organiser choice was not kept | none |
| 7 | Picker, Organiser only, Continue | Asks for dance styles | Dancer question for an organiser | none |
| 8 | Years dancing | Required | Same | none |
| 9 | "Looking for a dance partner?" | "No" pre-picked | Same | none |
| 10 | "Show us your face" | Photo required, Continue disabled | Hard wall for an organiser; photo takes 4 screens (tap, crop, preview, use) | none |
| 11 | "Not now" | Drops her on the London calendar | No organiser pointer | none |
| 12 | `/for-organisers` | Says "Sign in" 3 times while she is signed in | Page does not know she is signed in | img/12 |
| 13 | "Sign in to sell tickets" | Goes back into the dancer photo step | Loop into dancer onboarding | none |
| 14 | `/account/continue` | Redirects to the photo step (`returnTo=/account/p3/start`) | Blocked by the photo | none |
| 15 | `/account/o` | Goes straight to `/account/p3/start` without the photo | The two doors disagree | img/16 |
| 16 | Find your page | Search box; footer "New pages are by invite from the team" with "Have an invite? Create a page" | Says invite, offers no invite field | img/17 |
| 17 | Search "Musk" | "Musketeers: this page has no email on file yet. Ask to join and the team will check and get back to you." | Claiming is manual team approval, no timescale | img/18 |
| 18 | Create a page, name | "ZZ Walker Test" accepted | No invite check yet | img/19 |
| 19 | Which city? | Asked again (chose London at sign-up) | Duplicate question | img/20 |
| 20 | Create page | First tap: "Finish your dancer profile first". After the photo: "Creating a new organiser page needs an invite from the Bachata Calendar team." | Refusal only at the last tap, after five screens | img/21 |
| 21 | Photo detour (via "Finish your profile") | Returns to `/account/p3/start` at 0%; typed name and city are gone | Typed input lost | none |

## Not yet walked (hand to the new session)
Creating the page past the wall, adding an event, switching tickets on, payout setup, the organiser dashboard, what a dancer then sees. Needs an approved page or a safe way past the wall; ask the owner before any prod write.

## Code pointers
`src/pages/AuthCallback.tsx`, `src/lib/profileCompletion.ts`, `src/lib/accountRouting.ts`, `src/modules/organiser/shared/selfServeApi.ts`, `src/components/AnimatedRoutes.tsx` (routes `/account/continue`, `/account/o`, `/account/p3/*`). P3 and self-serve flags are ON in prod.
Related open problems: P328 (app/welcome shows sign-up questions to a finished dancer), P335 (ref capture dead in prod).
