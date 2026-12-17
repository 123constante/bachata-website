# Screen check fix C, round 2 handover

Branch already carried fb5607e (tickets.css, TicketsScreen.tsx, shell tabs, cases). Run on it: No-tickets matches.
Ticket-option-3, -close, Several-tickets: 3 differences each, all MiniTicket markup in TicketCard.tsx (outside the 3 allowed files): the mockup puts `b`, the date as bare text and `u` in ONE span (58px tall); the app has a separate date span.
Ticket-option-3-big: the app door view (DoorView in TicketCard.tsx) is a dark full-screen dialog; mockup is a light card ("Show this at the door", QR, red Close). Needs TicketCard.tsx.
Next batch: allow TicketCard.tsx (MiniTicket and DoorView).
