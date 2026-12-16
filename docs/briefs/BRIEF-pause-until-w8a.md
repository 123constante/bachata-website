# BRIEF: Pause until a date, Website slice W8a (a retried pause or date change reuses its idempotency key)

Brief-version: 1
Size: 4 files, about 200 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/pause-until-w8a, one PR. Push and report. Never merge or approve.
Plan source: plans/MONEY-GAPS-pause-until.md (idempotency should-fix). Behind the EXISTING switches flags.pauseUntil (OFF = byte-for-byte today). No new switch. No visible change, so no mockup.

PROBLEM: when "Change the date" (PausedCard.tsx, function `change`, around line 56-62: setBackOnCommand + saveNow) or the pause confirm (EventStatusSheets.tsx) is sent and the answer is lost (network drop, timeout, an 'unknown' result), tapping again builds a NEW idempotency key, so a command the server already ran can run twice. Other flows keep ONE key per command until it lands: see src/modules/organiser/p3/model/saveModel.ts (attemptFor, held attempt), src/modules/organiser/p3/screens/EditTray.tsx and the test src/modules/organiser/p3/screens/__tests__/cancelOneOff.send.test.tsx. Copy that pattern.

DO:
1. Read how saveNow / WriteStep take a key and what a lost-answer result looks like. Hold one key (and the version it was first sent against) per command signature (target series id + command kind + payload) in a ref; reuse it on a retry after an unknown/network result; clear it after success or when the person changes the date choice (new signature = new key).
2. Apply to PausedCard.tsx `change` and the pause confirm in EventStatusSheets.tsx. Do not change what the screens show.
3. Tests (model on cancelOneOff.send.test.tsx): same key on a retry after an unknown result (both screens); new key after a success; new key when the chosen date differs; flag-off path unchanged.

FAILURE LIST (tested): double tap while busy; retry after notPaused refresh; retry after 'blocked' answer (key must NOT be reused after a definite refusal if the server did not run it; follow what saveModel does for definite errors); component unmount and remount between attempts.

Handover docs/handover/pause-until-w8a.md with Verified / Not verified (you cannot walk).

## Files
- src/modules/organiser/p3/v2/PausedCard.tsx
- src/modules/organiser/p3/v2/EventStatusSheets.tsx
- src/modules/organiser/p3/v2/__tests__/pauseRetryKey.test.tsx
- docs/handover/pause-until-w8a.md
