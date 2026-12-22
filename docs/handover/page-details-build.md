# Handover: page-details build (job 1 of 2: card and one-tap Save)

Ticket dt_7c282b97701b. Branch `claude/page-details-build`. Brief: `brief/page-details:docs/briefs/page-details.md` (Brief-version 2).

## Done
- `missingDetails.ts`, `PageCard.tsx`, `Meter.tsx` moved from `prototype/page-details/` unchanged (markup, sizes, colours, words).
- `draftModel.ts`: `saveOneField` / `oneFieldPatch` -- one RPC call carrying ONLY the typed key; Website/Instagram read the current `socials` from the server first and send all of them with the one change (WhatsApp kept). The "never a partial patch" header comment rewritten.
- `FieldSheet.tsx`: `tone` (dark default, light for card/field-link sheets), `onSave` (one-tap Save, full-width orange, Cancel below, error box, closes only on success, off while empty), `progress` (meter), `onTyped`. Photo: an uploaded file is reused on a retry after a failed save.
- `EditInPlaceLayer.tsx`: 'card' slot = PageCard over `pageDetails` (the one list, via `cardModel`'s custom prompted list); latched once shown (Website stays, then "Your page is complete." until you leave); `#complete-your-page` anchor scrolled to after the card renders; `?complete=<field>` opens that field's light sheet; one-tap Save writes + invalidates both page caches (public and own) and Home; an old draft of the same field is cleared before the call (so the editor never jumps to "Saved").
- `page/index.tsx`: the same card on /account/o/page, live pages only.
- `OrganiserProfile.tsx`: rule 18 -- the "Just getting started" box no longer asks for About when the layer is loaded (copy names the card).
- `parts.tsx` (outside the file list, needed): the old `CompleteCard` is dead after the swap and knip (CI) fails on it; removed.

## Left / next steps
- PR not opened: this worker may not use `gh` (no `gh api`, porcelain refused). Open a PR from `claude/page-details-build` with the body below.
- Job 2 (dashboard row) not built, per brief. It should link to `/organisers/<slug>#complete-your-page` and read `pageDetails` from `missingDetails.ts`.
- Pre-existing, not fixed here (outside brief): the bar's Save (`saveDrafts`) re-sends `socials` with only instagram/website/facebook, so it drops a stored `socials.whatsapp` (11 of 53 seated organisers have one).
