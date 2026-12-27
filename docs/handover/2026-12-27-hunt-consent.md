# Hunt B46 + B93 build (branch `claude/hunt-consent`)

The work is finished. The bot opens the PR with a stub, and this session may not call the GitHub API, so the PR text is below. Replace the whole PR body with it.

---

## Summary
- **Claim link (B93):** opening it while signed in no longer takes the page. It looks first (`peek_organiser_claim_link_v1`), then asks "Is this you?" with the page name. Only "Make this mine" uses the link. Used, run-out, wrong or already-owned links show their screen at once. A typed code still takes the page with no extra tap.
- **Ticket box and team invite (B46):** the terms line shows on the email and code steps. A typed code records acceptance once, after any account swap, and never holds up payment or the invite.
- **Emailed link from the ticket box:** it now comes back to the same event and night with the ticket sheet open, records acceptance whatever the switches say, and skips the profile questions.
- **Source check:** a new place that can email a first sign-in code fails the tests unless it draws the terms line and records it, or is a named exception.

Brief: `docs/briefs/hunt-consent.md` on `brief/hunt-consent`. Look and words are the approved drawing.

## Please know before merging
- **The page name will not show yet.** `peek_organiser_claim_link_v1` is not on production (read 2026-12-27). Until the admin job lands, every signed-in person sees "this page", and a used or run-out link is only reported after the tap.
- **Supabase redirect list, please check.** It must allow `https://www.bachatacalendar.co.uk/auth/callback` with a query, or the emailed link falls back to the site home and records nothing. It cannot be read from here.
- **Team invite with `signinDoors` off:** the old screens have no terms line (the look was frozen), so nothing is recorded there. Recording it would claim consent nobody was shown.
- **A link already used by the same person:** the look does not say which page it was. With one page they go to Get paid, with several to their organiser home.
- **Basket:** it lives in one browser tab, so a buyer who taps the emailed link in a new tab picks tickets again.
- On an event's own address the emailed link signs in on www, then returns to the event. The person stays signed in there only while `sharedSession` is on.
- `?tickets=signed-in` is the new marker; `?tickets=open` still opens nothing, as its existing test requires.

## Checks (code at abb5540)
| Step | Result |
|---|---|
| New tests on the unfixed code | 59 fail; all pass with the fix |
| Unit tests (full run on this code) | 44728 pass, 13 fail: 12 live-database contract tests (no database access here) and `photoAiCheck`, a timing test in a file not touched here, which passes when run alone |
| tsc | 0 errors in branch files (missing generated route types only) |
| image widths, workflow artifact policy, P3 specs not skipped, entry point, going legacy RPCs, plan-hygiene and mojibake self-tests | pass |
| onboarding write doors, P3 refusal reasons | fail on code this branch does not touch (PR #3759 reports the same on clean main) |
| build, chunk cycles, integrity, legacy tables, legacy program RPCs, knip, dancer-area isolation, mojibake | pass |
| lint:architecture, rpc typing, wallclock brand, bundle budget, lazy route CSS | fail the same way on clean main |
| images (strict) | fails, no file of this branch listed |
| first-load requests | cannot measure in this sandbox (no prerendered page) |
| eslint on the two largest files | same count as main |
| /code-review, one round, low | no findings |
| e2e-smoke, preview and Lighthouse jobs | not run locally |

## Verified on real data
- Shapes surveyed: production, read-only counts, 2026-12-27. Claim links: none exist. Team invites: 1 open, 16 used, 6 revoked, 7 expired. Organiser pages: 55, longest name 34 characters, none blank. Pages per member: 24 people with one, 1 with two, 2 with three or more. Consent rows: 202, all terms_privacy at 2026-10-16.
- Checks run: a test for every answer the look can give, plus missing, slow, no signal and unknown; saved, refused and hanging consent on both ticket paths and the invite; the emailed link with the sign-up switch on and off, a full and an empty profile, on www and on an event address; the table above; browser walk at 390x844 and 320x640 with the longest production name length.
- NOT verified: a real emailed link end to end; the Supabase redirect list; the live look function; a consent row written on production; which switches are on in production; the preview deployment.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: 16 cases per size in Chromium on the real screens with a made-up server: ticket email, send, code; invite email, code; claim link live, longest name, look missing, look slow, used, wrong, owned, mine, Make this mine (double tap, one use), failure then Try again, Use a different email. No sideways spill, no page errors.
- Not verified: a real phone; real Stripe; a real email app opening the link.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAVcEGxzngoVSnuCUP
