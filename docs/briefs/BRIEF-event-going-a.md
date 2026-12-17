# BRIEF: event page group chat box + Tickets block (job A of 3)

Brief-version: 2
Branch: claude/event-going-a from origin/main
Lane: normal, Sonnet.
Size: 5 files, 400 lines
Design: docs/design/event-going-mockup.html.md

Owner-approved mockup (on branch brief/event-going): `docs/design/event-going-mockup.html.md`. Its CSS IS the spec: copy sizes, colours, weights and words exactly. Use explicit px (the site sets html font-size to about 13.5px on phones). Feature notes: `docs/design/event-going-feature.md`. Another job (B) is rebuilding the Who's going tile at the same time: do not touch it, `src/modules/going`, or the rating card.

Do not open a PR. Push the branch only.

## What main lacks
- the chat box has no "Group chat" title and no small outline button -- grep: Join the event&rsquo;s group chat
- the sticky bar has no edge-to-edge one-word block variant -- grep: variant="block"

## Files
- src/modules/event-page/bento/blocks/GroupChatBlock.tsx
- src/modules/event-page/bento/blocks/__tests__/GroupChatBlock.test.tsx
- src/modules/event-page/bento/EventStickyActionBar.tsx
- src/modules/event-page/bento/BentoPage.tsx (only the EventStickyActionBar props and bottom spacing)
- src/modules/event-page/bento/__tests__/ticketsBlock.test.tsx (new)

## What to build
1. Group chat (mockup `.box.chat`, `.wa`, `h2`): section title "Group chat", box, centred small outline pill "Join the event&rsquo;s group chat" with the WhatsApp logo, no arrow. Telegram / Discord / Facebook / other links: same button, brass border, that platform's logo. Delete the old `flags.groupChatCard` WhatsApp card branch (leave the flag line in featureFlags.ts). Keep the click record exactly as today. No link = nothing renders. BentoPage already hides it on ended and cancelled nights.
2. Tickets block (mockup `.go.buy`, `.quiet`, `.blank`, `.else`): new prop `variant="block"` on EventStickyActionBar, passed by BentoPage only. FestivalDetail also uses this bar and must look exactly as before. In the block variant there is one edge-to-edge block stuck to the bottom (max width 430, centred), height 58px plus the iPhone safe area:
   - in-site buy AND organiser ticket link: "TICKETS" (same destinations and click records as today);
   - no ticket link: "DIRECTIONS";
   - quiet states: dark block with today's words (including "Sold out online. Pay at the door.", which must fit on one line at 390 wide; shrink letter spacing if needed), keeping the small "Tickets elsewhere" link above where it exists today;
   - choose a night: dark block, still opens the Tickets page as today;
   - checking: blank dimmed block;
   - ended, cancelled, paused (kind none): nothing at all.
   The block variant behaves as one button whatever `flags.eventSheetBar` says. Keep `data-sticky-action-bar`, the `data-testid`s and `data-primary`. Page content must not end up hidden behind the block.
3. Search tests and e2e specs for the old words ("Buy tickets", "Get Tickets", "Join the group chat") that run against the event page and update the ones this change breaks.

## Done when
- new and updated unit tests cover every state above and FestivalDetail's default variant unchanged
- `npx tsc --noEmit` and the tests you touched pass
- screenshots are not required; say what you did not verify

## Inventory first
Before building, write INVENTORY.md in your handover notes: every field, state and option of the boxes you change (admin app, current Website, public page), file:line cited, GAPs listed. End with a coverage count.
