# BRIEF: event share sheet, match its picture (Website)

Size: 3 files, 40 lines
Brief-version: 1
Lane: normal (look only, no saves, no money). Branch: claude/evshare-look. Behind flag organiserMatchEventPage (already off); change no flag.

## What main lacks
- extends: `ShareBox` in src/modules/organiser/p3/v2/EventShell.tsx renders its sheet with the default V2Sheet look (orange main button, round X, grab handle, other font, title "Share Fri 11 Dec"). The approved picture is the same sheet style as the session sheet: title "Share", text "Close", dark main button.

## Design
Design: reuse the already-matched session sheet look (src/modules/organiser/p3/v2/sessionSheet.css, used by SessionSheetV2.tsx); no new values.

## Build
1. In `ShareBox`: import './sessionSheet.css'; pass `className="ses-sheet evs-sharesheet"` and `closeWord="Close"` to V2Sheet (same word SessionSheetV2 passes).
2. Sheet title is always "Share" (all callers, festival too). Remove the `title` prop from ShareBox and update both callers (EventShell.tsx, ../r4/R4FestivalTop.tsx). The footer button text on the pages does not change.
3. Buttons: "Send to WhatsApp" uses class `ses-main`; "Copy link" and "See it as dancers see it" use class `ses-ghost` (replace `btn pri` / `btn sec`). Anchors must not be underlined.
4. In eventShell.css delete the now-unneeded `.evs-sharesheet` rules and keep only what stops underline on the two anchors. The copy-refused text and link box must still be readable.
5. Keep every data-testid. Update tests that assert the sheet title or classes. Third file (R4FestivalTop.tsx) is a one-line prop removal and is allowed.

## Not in scope
The page behind the sheet, other sheets, sessionSheet.css itself, any flag.

## Done
PR with tests green. "Verified on real data": not applicable (look only).
