# Handover: name rule card on the Dancers page

PR #3824, branch `claude/name-rule-card`. Build finished; code head f4cc4ed, this file is the only change after it.

- tsc run on f4cc4ed: 0 errors in branch files.

## Left for the orchestrator
1. **PR body is NOT set.** `gh pr edit` is refused in this session (HTTP 403, GraphQL) and the ticket forbids `gh api`. Paste the text below the line; both body checkers pass on it.
2. **Isolation check is red** until six files are added to `seams` (listed below).
3. Merge together with admin PR 3797, not before.
4. CI results per job and the preview URL were not read, for the same reason as 1.

---

## Summary
A signed-in dancer whose profile is not finished now sees on /dancers why they are not listed ("You are not on this page yet"), with one button to fix it. After saving they come back and see "Saved. You are on this page now" once.

**Merge is held:** goes in together with admin PR 3797. Until then the database counts a short name as finished, so the short-name card does not show.

- `NotListedCard` and its CSS are moved from the approved drawing (`claude/name-rule-draw` at 2c9503777). `ListedSlot` decides who sees it.
- From the card, only the missing required answers are asked, then back to /dancers. No roles question, no later steps. "Not now" and the phone's Back also return to /dancers.
- A brand-new account (under 24 hours) that signs up from /dancers without tapping the card still gets every sign-up question. Without this, the new rule would have cut their sign-up short.
- The finish-profile banner is hidden on /dancers (not on /dancers/someone).
- A blank first name with a hidden surname never shows any part of the surname.

## Needs a decision before merge
- **`check:dancer-area-isolation` is RED (6 files).** The brief changes `dancer-app` and these files in one PR, but they are not on the approved list, and the brief says do not touch `scripts/**`. The orchestrator needs to add to `seams` in `scripts/dancer-area-isolation-allowlist.json`: `src/components/CommunitySpotlight.tsx`, `src/lib/publicName.ts`, and in `src/modules/community-page/`: `CommunityPage.tsx`, `ListedSlot.tsx`, `NotListedCard.tsx`, `notListedCard.css`.

## Worth knowing
- Unfinished teachers, DJs and organisers get no card (as briefed) and now no banner on /dancers either; the banner still shows on other pages.
- A finished visitor still sees today's "Create your free profile" button. The brief says only "no card and no line".
- No public read carries the hide-surname setting, so the new rule in `publicName.ts` only works where a caller passes it. The database masks names before that: for a blank first name it returns the first word of the display name, which could be the surname. No such row exists today. Check that admin PR 3797 covers it.
- Archived wording is new, not in the drawing: "Your dancer profile is closed, so you are not on this page. Message us and we will help."
- Size: slightly over the 500-line cap, mostly tests. Two existing tests outside the brief's list said the banner shows on /dancers (`reminderBanner.today`, `dancerAppChrome`); step 5 reverses that, so both now expect it hidden.

## Tap table
| Button | Destination |
|---|---|
| Finish my profile / Fix my name | /finish-profile?returnTo=%2Fdancers, then only the missing questions, then /dancers |
| Not now (on those questions) | /dancers |
| My profile (on the Saved line) | the person's own dancer page |
| Message us on WhatsApp (archived profile) | WhatsApp chat with us |

## Six situations
- [x] Signed out: today's block. Short names refused by the existing rule (#3822).
- [x] No signal: today's block; a failed save keeps the typed name (walked).
- [x] Reload or Back: line not repeated, card gone; Back returns to the card (walked).
- [x] Second save: ignored while busy (existing guard, unchanged, no new test).
- [x] Account type: card for dancer-only accounts.
- [x] Off or not loaded: no card until the profile is loaded.

## CI steps run locally
| Job | Result |
|---|---|
| Unit tests | 45,552 passed, 20 failed. One was `dancerAppChrome`, now fixed. The rest are not from this branch: 12 need the live database key, `allEventsList.city` and 5 `integrityCouldNotRun` also fail on main, and 1 more `integrityCouldNotRun` failed only in the full run. |
| New tests | 32 pass. The first 30 were run on unchanged main first: 17 failed there. |
| Typecheck | 0 errors |
| Knip, mojibake, integrity, hook lint | pass |
| Dancer-area isolation | RED, see above |
| Architecture guard | legacy tables, legacy RPCs, image widths, artifact policy, P3 specs pass. `lint:architecture`, `check:images` (strict), `check:onboarding-write-doors`, `check:p3-refusal-reasons` fail the same on main |
| `check:rpc-typing`, `check:wallclock-brand` | fail the same on main |
| Build, chunk cycles | pass |
| Bundle budget, first-load requests | could not measure here (same on main) |
| Lazy route CSS | fails the same on main |
| e2e, phone suite, Lighthouse, doc weight | not run |

## Verified on real data
- Shapes surveyed: read-only counts of production dancer profiles by archived, hidden, has account, other role, each of the four items missing, short name and empty roles; also surname hiding by which name fields are blank.
- Checks run: table tests for every situation in the brief, red on main first; the CI steps in the table above; browser walk at 390x844 with made-up data in the same shapes.
- NOT verified: a real signed-in account against the live database; behaviour with admin PR 3797 applied; CI results on GitHub; the preview URL (not reachable from this session).

## Phone QA
- Sizes checked: 390x844 for every flow, 320x640 for the card; nothing spills sideways.
- Walked: signed out; short name, failed save, retry, Saved line, reload; the same with the dancer area closed; Back from the name question; two things missing; archived profile.
- Not verified: a real phone; choosing a city or uploading a photo from the card; the automated phone suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEr7dkRCG5qWoiSxzi
