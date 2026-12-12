# My events: plain draft list and delete sheet (ledger row my-events-drafts)

Size: 5 files, 220 lines
Repo 123constante/bachata-website, base main. Look change behind a NEW flag, off.

## Files (only these)
1. `src/lib/featureFlags.ts`: add `organiserMatchDrafts: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_DRAFTS === 'true'`, same style as `organiserMatchStates`.
2. `src/modules/organiser/p3/r4/R4EventsMatch.tsx`
3. `src/modules/organiser/p3/r4/r4EventsMatch.css`
4. `src/modules/organiser/p3/r4/DeleteDraftSheet.tsx`
5. New test `src/modules/organiser/p3/r4/__tests__/matchDrafts.flag.test.tsx`

## When the plain list shows
Flag on AND at least one coming event AND every coming event is a draft with no dated night AND no past parties.
Any other case, and flag off: today's screen, unchanged. `?show=drafts` keeps today's screen.

## Plain list (390x844; px values exact, from the owner mockup)
- Title `My events`: same classes as the empty state (`r4me-title r4me-big`): 23px/700, centred, margin 24px 0 16px, letter-spacing normal. Title top edge at y=34.
- One row per draft, a Link to `P3_PATHS.event(id)`: flex, centred, gap 10px, min-height 56px, padding 8px 0, border-bottom 1px solid #e8e2dc.
  - Left (flex 1): name 15px/600, line-height 20.25px, #1d0a03; under it `No date yet` 12px/400, line-height 16.2px, #6b5f57, block.
  - Right: tag `Draft`: 12px/700, line-height 16.2px, #1d0a03, background #f7f4f1, border 1.5px dashed #b9ada2, radius 99px, padding 4px 10px.
- Under each row, only when `organiserDraftV2` is on and the user owns it (existing `ownedIds`): text button `Delete this draft`: block, full width, min-height 44px, margin-top 10px, centred, 14px/600, #b3261e, no border, no background. Keep `data-testid="r4-delete-draft"` and aria-label `Delete draft <name>`.
- No `Put it live` button, no chips, no `Delete draft` outline button on this face.
- Bottom: existing `.r4me-foot` with `+ New event` (show it on this face too).
- Keep the existing `Draft deleted.` notice, `RemovedToast`, `HomeNotices` and load-error line.

## Delete sheet (when the flag is on, from any face of this screen)
Title `Delete this draft?` with `Close` (existing `Sheet`). NO body sentence. Buttons:
- `Yes, delete it`: full width, min-height 52px, background #1d0a03, white, radius 14px, 15px/700, no margin.
- `Keep it`: full width, min-height 48px, transparent, border 1.5px solid #e8e2dc, radius 14px, 15px/600, #1d0a03, no margin.
Sheet: white, radius 22px 22px 0 0, padding 16px, gap 10px, scrim rgba(20,8,0,.45). Header 19px/700 (line-height 25.65px), 40px high; `Close` 19px/600 #b9481a, flush right.
Scope the sheet CSS under `.r4me` in r4EventsMatch.css (the sheet renders inside it); do not edit `Sheet.tsx` or p3.css.
Pass the new look as a prop to `DeleteDraftSheet` (other callers unchanged).
Failure: keep today's message (role alert) and `Try again` in place of `Yes, delete it`. Busy and double-tap protection unchanged.

## Tests
Flag off: screen and sheet unchanged. Flag on: plain list for one draft and for two; a draft WITH a date, a live event, or past parties = today's screen; non-owner has no delete; `Keep it` sends no call; `Yes, delete it` sends one call and the row goes; failure shows the message and Try again.

## Rules
HTML entities in JSX (no raw Unicode punctuation). Do not touch density-excluded files. PR body from the template, flag off.
