# Handover: hunt wave 3 tickets (dt_f332f54fb9bf)

Branch `claude/hunt-w3-tickets`. Done: B26, B33, B37, B39, B40, and the website half of B38.

**The PR is not open.** `gh pr create` and `gh pr list` answer 403 in cloud sessions (GraphQL is off), and the ticket forbids `gh api`. Next step: open one PR from this branch to `main` with the text below. Suggested title: `fix(tickets): checkout return, promo link, code boxes and the remembered going tap (B26 B33 B37 B38 B39 B40)`. Add the Vercel preview link to it.

tsc run on d1a042f: 0 errors in branch files (only docs changed after it).

Everything below this line is the PR body.

---

## Summary
Six checkout, sign-in and going bugs from hunt wave 3 (brief `docs/briefs/hunt-w3-tickets.md`, branch `brief/hunt-w3-tickets`). No new screen, step or look; no database change.

- **B26, fixed.** The "I'm going" tap remembered across sign-in is no longer dropped when the check or the save gets no answer. A failed check goes on to the save, where the server decides. A failed save keeps the tap, the box shows its existing words with the button live, and the tap is tried again when the phone is back online or the page is looked at again. It is forgotten only on success or a real refusal (night over, cancelled, event closed, unknown night).
- **B33, fixed.** Backing out of Stripe reopens the ticket sheet with the basket and "Payment cancelled. You weren't charged." on the event page and the festival page. One page-level hook (`src/hooks/useCheckoutReturn.ts`) reads the marker, removes it from the address, forgets the order reference and opens the sheet; the copies in both ticket screens are gone. The hold is given back once, by the sheet's existing release call.
- **B37, fixed.** `?code=` fills the promo box on the live picker too. It is still applied only by a tap.
- **B38, website half fixed.** The message now says "held for up to 15 minutes". Prod reserve functions v4 and v5 use `interval '15 minutes'`.
- **B39, fixed.** Only a first fill or a paste sends a code by itself. Once the boxes have been full, a changed digit waits for the existing "Try again" button.
- **B40, fixed.** One resend wait (60 s) for every code box. A send refused as too soon says to wait and restarts the countdown.

### Left for later
- B38, admin repo: return `hold_expires_at` or `retry_after` with `rate_limited`. The contract check of the 15 minutes against the reserve function is not built (outside the listed files).
- B33: when the night can no longer be sold, the sheet does not open, so the hold is not released early; the server ends it at 15 minutes.

### Notes for the reviewer
- One file outside the brief's list: `src/hooks/useCheckoutReturn.ts`. The brief asks for one page-level hook, and `flagOff.test.ts` forbids the event page a static import from `modules/tickets`.
- Tests changed because they pinned a bug or its old place: 30 s to 60 s (`EmailCodeProof`, `claimCreamBox`, `ClaimDoor`, the `auth.today` snapshot, the `Door` checksum); "about 30 minutes" to "up to 15 minutes" (`checkoutFixes`, `reviewFixes`); the cancel marker is now removed by the page, so `screens.matrix` and `reviewFixes` mount the page hook; `primaryKindNight` gained the router the real page always has.
- First load, same build on both sides: event page +0.5 KB, chunk count unchanged.

## Inventory
| Screen | Save or send | Test |
|---|---|---|
| Event page going box, festivals page going | `set_my_going_v1` | `goingIntent.test.tsx` 12 to 14 |
| Event page, return from Stripe | release own hold | `checkoutReturn.test.tsx` |
| Festival page, return from Stripe | release own hold | `checkoutReturn.test.tsx` |
| Live ticket picker, classic ticket block | checkout (unchanged) | `promoLink.matrix`, `ownHold.matrix` |
| Sign-in popup, sign-in panel, picker code card | verify code | `codeCorrection.test.tsx`, `ticketCodeStep.test.tsx` |
| Emailed-code box (claim, organiser) | send code | `EmailCodeProof.test.tsx`, `otpResendWait.test.ts` |

Coverage: 6 of 6 rows have a test. The festivals page shares the going hook under test and has no new test of its own.

## Verified on real data
- Shapes surveyed: read-only counts of prod ticket types by status, series-wide or per night, free or paid, close date (on sale 18, draft 9, paused 9), and the hold interval in the prod reserve functions. Going states and sign-in errors were not surveyed.
- Checks run: each bug's new tests fail without the fix and pass with it (B38 changes the two existing copy tests); tsc 0 errors; test:unit in two halves (red only in 5 files that need the live database key or a different TypeScript setup, all red on main here too: four `*.contract.test.ts` and `integrityCouldNotRun`); knip, dancer-area isolation and mojibake pass; browser walk at 390x844 on made-up event data.
- NOT verified: a real Stripe cancel, a real emailed code and a real going save. lint has 8 red links; the 7 checks behind them also fail on main with the same output. The bundle-budget script cannot read vite.config.ts in this sandbox, on main too, so first load was measured by hand.
## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways.
- Walked: event page opened from the Stripe cancel address: sheet open, note, 2 tickets kept, code filled, address cleaned; reload shows the plain page; reopening tickets shows no note.
- Not verified: the festival page, the code boxes with the Try again button and the going box in a browser (component tests only); a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDKkVAT4w7Mf8vDosY
