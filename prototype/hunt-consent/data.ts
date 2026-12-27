// MOCKUP ONLY: every name, address and price here is made up.
export const TOKEN = 'ab'.repeat(32);
export const EMAIL = 'alexandra.konstantinopoulou@example.com';
export const PAGE_NAME = 'Moonlight Bachata Nights';
export const INVITE = { status: 'open', organiser_name: PAGE_NAME, inviter_first_name: 'Ricky', email_hint: null };
export const TICKET_TYPES = [
  { id: 'a', occurrenceId: null, name: 'Party', pricePence: 1000, status: 'on_sale' as const, remaining: 30, salesOpenAt: null, salesCloseAt: null },
  { id: 'b', occurrenceId: null, name: 'Class and party', pricePence: 1800, status: 'on_sale' as const, remaining: 12, salesOpenAt: null, salesCloseAt: null },
];
