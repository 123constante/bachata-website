# BRIEF: Pause until a date, W3 fix round 1 (PR #3311)

Size: 5 files, 300 lines
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (FROZEN mockup v3). Spec: docs/briefs/pause-until-app/spec/{paused,back-on,error,loading}.json. Ignore the `nav` tab bar.
Repo: 123constante/bachata-website. Branch: claude/pause-until-w3 (existing PR #3311, push on top of head 4e092a880, do not force-push, do not open a new PR). Stop after the push and report. Never merge or approve.
Review that drives this: independent review FAIL, findings below (all behind flags.pauseUntil; OFF must stay byte-identical).

FIRST update docs/handover/pause-until-w3-INVENTORY.md: every field, state and option of the paused card in the spec (paused.json, back-on.json) vs the current Website code (file:line), the admin app editor and the public page, GAPs listed, ending with a coverage count. Then fix.

FIX, in this order:
1. BLOCKING. EditorV2.tsx:114-117 + EveryBody.tsx:295: `?pause=` sticks when PausedCard does not render (all coming nights cancelled, or draft), forcing the Every tab for good. Build pauseParam from the same condition as pausedCardOn, or drop the param right after it is read. Test: paused series with all nights cancelled + ?pause=keep -> Night tab reachable.
2. Resume now (EveryBody.tsx:288-293): use noUndo so the toast has no Undo (Undo would re-pause with no back date).
3. PausedCard.tsx notPaused branch: the message "This event is no longer paused." must survive the card unmounting (toast or the page-level message), not live inside the card.
4. EventStatusSheets.tsx change mode: busy label, errTitle, blockedTitle must not say "pause" when the event is already paused (e.g. "Saving…", "We could not save the date", "Can't change the date yet"). Check wording with the existing copy style, plain words.
5. Push back (openPicker): offer only dates AFTER ws.backOn (when set).
6. MATCH THE FROZEN MOCKUP exactly (spec paused.json): dark card (target box #3b2415, head #ffa668, text #f1ecf5, Change-the-date button bg #272030 border #493e57 text #f1ecf5), gaps 10px, section padding 16px, p line-height 20.3px if the spec says so; card sits directly under the title / "Every Wednesday · Paused" line (screen G), not at the bottom of the Every tab. Build from the spec numbers, not from this text.
7. Copy not in the mockup: remove "Kept. Nothing changed." and its 2px kept border (Keep landing = highlight only per screen J, no new words) and "Paused, no date yet" / "Not sure yet. We remind you after 30 days." -> use the mockup's no-date line: "Paused since <d>, no date. Add a back-on date" (screen G) as a tappable control that opens the picker. Loading/error/resuming words may stay.
Do NOT build screen J sign-in landing (own later slice).

Tests for 1, 2, 5, 7. Update docs/handover/pause-until-w3.md Verified / Not verified (say plainly the card was compared to the spec numbers). No other files.
