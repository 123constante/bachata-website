# Handover: event-going-a (chat box + Tickets block)

## Done
- GroupChatBlock: "Group chat" title, box, small outline pill "Join the event&rsquo;s group chat"; WhatsApp green border, other platforms brass border + own logo; old groupChatCard branch deleted (flag line left); click record unchanged; no link renders nothing.
- EventStickyActionBar: new variant="block" (BentoPage only). TICKETS / DIRECTIONS / quiet dark blocks / choose a night / blank checking / nothing for kind none. "Tickets elsewhere" kept above. 58px + safe area, max 430. One button regardless of eventSheetBar. FestivalDetail default variant untouched.
- BentoPage: passes variant="block", bottom padding 160px + safe area. index.css: footer clearance rule for the block variant (one line, outside brief file list).
- Tests: GroupChatBlock.test rewritten, ticketsBlock.test new; ticketLeadPage.matrix no longer requires a bar when nothing is offered; e2e specs updated (walk-event-tickets-page, live/shape-matrix) for the new word TICKETS.

## INVENTORY (short)
Chat box: url (BentoPage.tsx actions.whatsappLink), eventId, platform glyph (whatsapp/telegram/discord/facebook/generic) = 5 states. Bar: kinds buy, choose-night, quiet, pending, ticket-link, directions, none = 7 states, all covered by ticketsBlock.test. GAPs: none found. Coverage 12/12.

## Not verified
- No browser walk at 390x844 / no screenshots (brief: not required). Block width of the long sold-out line checked only by letter-spacing/font-size reasoning + nowrap, not by eye.
- e2e specs not run (need mock server). Preview not checked.
- No PR opened (brief says push only).
- tsc run: 0 errors (whole project). Vitest src/modules/event-page + tests/client: all pass.
