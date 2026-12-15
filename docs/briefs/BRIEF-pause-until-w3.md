# BRIEF: Pause until a date, Website slice W3 (paused card: Back on, Resume now, Change the date; email links)

Size: 5 files, 400 lines
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (FROZEN mockup v3). Spec: docs/briefs/pause-until-app/spec/{paused,email-link,back-on,blocked,loading,error,no-signal}.json. Ignore the `nav` tab bar in every spec (tool chrome). Build from the spec numbers. Behaviour: docs/briefs/pause-until-app/FEATURE.md.
Repo: 123constante/bachata-website. Base: origin/main WITH W1 and W2 merged. New branch claude/pause-until-w3, one PR. Stop after the push and report. Never merge or approve.

FIRST write docs/handover/pause-until-w3-INVENTORY.md (every field/state/option of the current paused state in EveryBody.tsx, eventPage.ts hide/show maps and the mockup screens G and J, file:line, GAPs) ending with a coverage count.

BUILD behind flags.pauseUntil (OFF = unchanged): (1) paused card in the weekly body (EveryBody.tsx + src/modules/organiser/p3/data/eventPage.ts): show "Back on <day>" from ws.backOn, or the "Not sure yet" line when null; buttons Resume now (existing set_lifecycle live) and Change the date (reuse W2's picker; sends setBackOnCommand(date|null)). (2) EditorV2.tsx reads ?pause=keep|pushback exactly like the existing `night`/`tab` params and clears it after use: keep = scrolls/opens the paused card with Keep highlighted per screen J (no write); pushback = opens the Change the date picker. Unknown value = ignored. Not-paused series ignores the param. (3) every failure path maps through mapPauseError, typed/chosen date kept, never raw text; kind 'notPaused' refreshes the page.
Tests for each. Handover docs/handover/pause-until-w3.md with Verified / Not verified. PR body per ticket text, preview URL in it.
