import type { R4StripeCard } from './r4StripeCardModel';
import { TIX_BTN, TIX_CARD } from './R4TicketsV2';

/** Payout status card, new look (flag organiserLookTickets): hero card, the model's own words, ONE big button. Same model, same test ids. */
export function StripeStatusCardV2({ m, onGo }: { m: R4StripeCard; onGo: () => void }) {
  return (
    <section style={TIX_CARD} data-testid="stripe-status-card" data-kind={m.kind} data-v2="1">
      <h2 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0, color: '#1d0a03' }} data-testid="stripe-card-title">{m.title}</h2>
      {m.body && <p style={{ fontSize: 16, color: '#5f5248', margin: '8px 0 0' }} data-testid="stripe-card-body">{m.body}</p>}
      {m.pct !== null && (
        <div role="img" aria-label={`${m.pct}% done`} data-testid="stripe-card-bar" style={{ height: 6, borderRadius: 3, background: '#efe8e1', margin: '14px 0 0', overflow: 'hidden' }}>
          <div style={{ width: `${m.pct}%`, height: 6, background: '#f0703a' }} />
        </div>
      )}
      <button type="button" style={TIX_BTN} onClick={onGo} data-testid="stripe-card-go">{m.button}</button>
    </section>
  );
}
