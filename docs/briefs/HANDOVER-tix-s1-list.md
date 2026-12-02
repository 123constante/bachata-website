# HANDOVER tix-s1-list (B1)
Done: flag ticketEditorV3 (+.env.example), tickets3/ (model, TicketList, css, 49-test matrix), route wiring in P3Routes (V3 wins over organiserEditorV2; old route kept when off), INVENTORY.
Left: Tickets-tab entry and events/:seriesId/all ticket link NOT changed (follow-up). Add/tap go to "Coming soon" stub `tickets/new` (TicketsV2 sheet is not reusable in 5 files). B2 builds the editor.
Not verified: 390x844 browser walk, prod-shape survey (no browser/DB walk done), CI jobs beyond vitest + tsc + mojibake. tsc run on HEAD: 0 errors.
PR not opened: gh pr is refused in this environment; open from branch claude/tix-s1-list.

## Fix round 1 (brief BRIEF-tix-s1-list-fix1, review 2753-r1 FAIL)
Done: INVENTORY re-checked (26 items: 16 covered, 3 changed, 1 dropped, 6 gaps); month 'long' + doc comments; early price shown when early tier open (paid only); visible reason line for non-On-sale; "sales closed <date>" for Ended; pill inside bold name; margins removed, colour #1a1a1a; unknown sales say "M tickets"; free says "reserved"; recurring rows carry "for <date>"; cancelled date (or one-off whose only date is cancelled) reads Ended via ticketStatusWord; back link 44px; merged imports; new ticketList.routes.test.tsx (real P3Routes render: flag off -> TicketsV2 title, flag on manager -> counts, no money).
Verified: vitest tickets3 + organiser consistency.matrix: 116 passed; tsc: 0 errors in tickets3; check:mojibake clean.
Not verified: 390x844 browser walk; prod shape survey; PR checks per job; admin app list (repo not in sandbox); lint chain / pre-ship; new tests were not run against the unfixed code first.
PR body (worker cannot run gh): must add the line "Do not turn ticketEditorV3 on for anyone before B2 (card tap and Add a ticket go to a Coming soon stub; Stripe connect, pay-at-door, ways-in blocks are hidden)".
