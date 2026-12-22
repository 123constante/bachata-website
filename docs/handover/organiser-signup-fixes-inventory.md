# Inventory: /start-organiser (P540, P542, P543, P544)

`S` = `src/modules/organiser/self-signup/SelfSignupPage.tsx`, `A` = `src/modules/organiser/claim-link/AboutYouScreen.tsx`.
Line numbers are this branch.

| # | Screen / item | Collected or shown | Where | Public page | Status |
|---|---|---|---|---|---|
| 1 | Email | email to prove | S:355-356 | not shown | ok |
| 2 | Code | code, Resend, errors | EmailCodeProof.tsx | - | P542 fixed |
| 3 | Finish-first refusal | missing dancer fields | S:72-84 | - | step label removed |
| 4 | Who | name, city, match card (Yes / No) | S:303-334 | name, city | step label removed |
| 5 | First event | name, date, Skip, error | FirstEventStep.tsx:26-33 | draft only | ok |
| 6 | Social | Instagram or website, preview | SocialStep.tsx:39-51 | OrganiserProfile.tsx:856-882 | ok |
| 7 | Refused / working | message, retry, own page | S:232-235 | - | ok |
| 8 | Result | outcome line, Continue | S:244-246 | - | ok |
| 9 | About you: first name, photo | saved values, editable | A:97-101 | dancer profile | P540 fixed |
| 10 | About you: phone, email, show contact | typed | A:103-112 | contact (OrganiserProfile.tsx:859-860) | GAP 2 |
| 11 | Done | tick, line, URL, Share, See my page, Go to organiser home | S:262-268 | /organisers/:slug | P544 fixed |
| 12 | Header | breadcrumb | siteIa.ts `organiser.start` | - | P543 fixed |
| 13 | Save later | link to organiser home | S:199 | - | ok |

## Root causes
- **P540**: `AboutYouScreen` started first name and photo as `''` and never read `dancer_profiles`. Also,
  `save_my_about_you_v1` only fills a BLANK name or photo, so a changed prefilled value would have been dropped.
- **P542**: the email step's "Email me a code" only switched screen; `EmailCodeProof` then showed a second
  button of the same name, and only that one sent.
- **P543**: the page reused the `invite.redeem` crumb. "Step n of 2" was shown after many screens with more to come.
- **P544**: "See my page" linked to `ORGANISER_AREA_HOME_PATH`.

## GAPs
1. **Server refuses About-you Save for self sign-ups (not fixed here; needs an admin-repo migration).**
   `save_my_about_you_v1` requires `_organiser_claim_v2_claimant_p5`, which is true only for a used `claim_v2`
   invite. `organiser_onboard_v1` creates none, so the answer is `not_claimant` and the screen shows
   "Something went wrong, try again." Read-only count 2026-12-22: 4 self-serve owners, 0 pass the check.
   An edited name or photo is still saved (separate write, first); phone, email and "show my contact" are not.
2. Phone, email and the "show my contact" tick are not prefilled (not in the brief). The tick is always sent, so
   an untouched box sends `false`.
3. A new email with no account: `EmailCodeProof` is used without `createUser` here, so the send may be refused.
   Not reproduced; not changed.
4. Admin app: not readable from this session, so its organiser fields are not compared.
