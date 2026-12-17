# BRIEF: event page new Who's going box + faces grid (job B of 3)

Brief-version: 2
Branch: claude/event-going-b from origin/main
Lane: careful, Opus (save path).
Size: 5 files, 400 lines
Design: docs/design/event-going-mockup.html.md

Owner-approved mockup (on branch brief/event-going): `docs/design/event-going-mockup.html.md`. Its CSS and script ARE the spec for every state: copy sizes, colours, weights and words exactly. Use explicit px (the site sets html font-size to about 13.5px on phones). Read `docs/design/event-going-feature.md` in full (journeys, data rules, silent decisions). Job A is changing the chat box, sticky bar and BentoPage: do not touch them. Job C (later) adds saving by itself after sign-in: not yours.

Do not open a PR. Push the branch only.

## What main lacks
- the event page tile has no big-number card with overlapping faces -- grep: data-testid="going-faces"
- no four-across everyone grid with gold rings -- grep: EveryoneGrid

## Files
- src/modules/event-page/bento/blocks/RsvpBlock.tsx
- src/modules/event-page/bento/blocks/RsvpBlockPlaceholder.tsx
- src/modules/event-page/bento/blocks/EveryoneGrid.tsx (new)
- src/modules/event-page/bento/blocks/__tests__/whosGoingBox.test.tsx (new)
- the existing rsvpBlock test file

## What to build
1. The "Who&rsquo;s going" / "Who went" box as in the mockup: title, night line (date, no time), big number, "going", up to 5 overlapping 46px faces (no spinning rings on the card), names line, one button, one line under it. States: signed in, going, signed out, guest, unfinished profile, no dancer profile ("Set up my profile", same destination as the setup-profile card already on main), saving, save failed, loading, list load failed ("I'm going" stays usable), ended, ended and went, cancelled, no names now (paused), nobody yet ("1st / will it be you?"). Extra error codes (rate limit, night not found, unknown, couldn't check own list) use the save-failed design. No night on the page = no box.
2. NO untick anywhere on the event page: once going, a flat "You're going" / "You went" label with no tap. The festival hub and organiser screens keep today's behaviour: do not change what `goingState`, `useNightGoing`, `GoingButton` or `GoingPeopleSheet` do for them. Put the event-page-only differences in the event-page files (words may be added to `goingCopy.ts`).
3. Faces: the viewer's own face is first and reads "You"; remove the viewer's own row from the list (by dancer profile id; hidden page with no id: by first name). Not counted (incomplete profile) = no "You" face. Photo where shown, else coloured initial.
4. EveryoneGrid: tapping the faces opens a sheet, 4 across, gold rings (mockup `.sheet`, `.cm-*`; under 360px wide the faces shrink to 60px), up to 200 people (ask `get_nights_going_v1` for 200 when opened; names already loaded show first; a failed fetch keeps them), "+N more" above 200. Names link to the public dancer page and count a profile view (`emitProfileView`), as today; hidden page = name only. Back from a dancer page returns to the event.
5. Keep the page's existing cheap first load: lazy-load the grid; the placeholder mirrors the new box.
6. Typed nothing, but saves: keep optimistic count with rollback, one save in flight, the end-of-night re-check on tap.

## Done when
- unit tests cover every state above, no un-go call is ever sent from this box, and the hub's button behaviour is unchanged
- `npx tsc --noEmit` and the tests you touched pass
- say what you did not verify

## Inventory first
Before building, write INVENTORY.md in your handover notes: every field, state and option of the boxes you change (admin app, current Website, public page), file:line cited, GAPs listed. End with a coverage count.
