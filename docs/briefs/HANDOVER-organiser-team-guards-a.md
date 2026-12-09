# Handover: organiser team guards A (P384, P376)

Done: flag `organiserTeamGuardsA` (VITE_ENABLE_ORGANISER_TEAM_GUARDS_A, default off). P384 raffle series switch blocked for manager/contributor with owner note; P376 live ticket editor asks the owner (Send them a message, t-pay-send), no Save for team members. Tests: src/modules/organiser/p3/__tests__/teamGuardsA.test.tsx (13; 6 fail on unfixed code).
Left: 390x844 browser walk not done; flag stays off until owner enables it.
tsc run on branch head: 0 errors in branch files (4 pre-existing TicketEditor.tsx errors about wrote/createdId exist on main too).
