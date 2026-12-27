// The slim top bar of the ticket link page (owner click 2026-12-27): the site header's own logo on the site header's own
// colours, and nothing else. No search, no section row; the logo is not a link, so a thumb at a busy door cannot leave the page.
import bachataCalendarLogo from '@/assets/brand/bachata-calendar-logo.png';

export function TicketLinkBar() {
  return (
    <header data-testid="ticket-link-bar" className="border-b border-primary/10 bg-background" style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 16px' }}>
      <img src={bachataCalendarLogo} alt="Bachata Calendar" width={1639} height={192} style={{ height: 20, width: 'auto', maxWidth: '100%' }} loading="eager" decoding="async" />
    </header>
  );
}
