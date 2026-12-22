// How to pay: the pure half of the payment mapping, shared by the organiser
// Prices screen and the public event page so both read the same labels.
// event_series_p5.payment_methods is a comma list of these codes.
export const PAYMENT_METHODS = ['ticket_link', 'door', 'bank_transfer', 'cash', 'free'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  ticket_link: 'Ticket link',
  door: 'Pay at the door',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  free: 'Free',
};

const isMethod = (v: string): v is PaymentMethod => (PAYMENT_METHODS as readonly string[]).includes(v);

/** The stored list as codes, in screen order; unknown or repeated parts are dropped. */
export function parsePayment(stored: string | null | undefined): PaymentMethod[] {
  const parts = new Set((stored ?? '').split(',').map((p) => p.trim()).filter(isMethod));
  return PAYMENT_METHODS.filter((m) => parts.has(m));
}

export const paymentText = (picked: readonly PaymentMethod[]): string => picked.map((m) => PAYMENT_LABEL[m]).join(', ');

/**
 * Words for the event page's orange how-to-pay bottom bar, or null for no bar (owner pick 2026-12-22).
 * The ticket link never counts here (it has its own TICKETS bar); a night with "no door" drops door.
 * Nothing picked reads as the door, unless this night has no door.
 */
export function payBarWords({ stored, noDoor, signupRule }: { stored: string | null | undefined; noDoor: boolean; signupRule: string | null | undefined }): string | null {
  // Only courses carry it; drop_in behaves as no rule.
  if (signupRule === 'sign_up_first') return 'Book with the organiser first.';
  const picked = parsePayment(stored).filter((m) => m !== 'ticket_link' && !(noDoor && m === 'door'));
  if (picked.includes('free')) return 'Free entry';
  const door = picked.includes('door');
  const bank = picked.includes('bank_transfer');
  const cash = picked.includes('cash');
  if (door && bank) return 'Tickets at the door, or pay by bank transfer';
  if (door) return 'Tickets available at the door';
  if (bank && cash) return 'Pay by bank transfer or cash';
  if (bank) return 'Pay by bank transfer';
  if (cash) return 'Pay in cash';
  return noDoor ? null : 'Tickets available at the door';
}
