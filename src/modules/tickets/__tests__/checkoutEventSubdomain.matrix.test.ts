/**
 * P254: ticket checkout on an event sub-address (https://<label>.bachatacalendar.co.uk).
 * www/apex /event/<id> 301s there, so the ticket picker opens on that origin: the origin
 * check must accept it, the return links must come back to a path the sub-address serves,
 * and /tickets/thanks must be served there (the order id lives in per-origin sessionStorage).
 */
import { describe, expect, it } from 'vitest';
import { buildCheckoutBody, cancelReturnPath, checkoutOriginOk } from '../ticketCheckoutModel';
import { eventHostForwardUrl } from '../../../../app/lib/eventHostForward';

describe('checkoutOriginOk: event sub-address origins', () => {
  it.each([
    'https://bachatacalendar.co.uk',
    'https://www.bachatacalendar.co.uk',
    'https://cocoloco.bachatacalendar.co.uk',
    'https://salsa-night.bachatacalendar.co.uk',
    'https://a.bachatacalendar.co.uk',
    'https://x1.bachatacalendar.co.uk',
  ])('allows %s', (origin) => {
    expect(checkoutOriginOk(origin, '')).toBe(true);
  });

  it.each([
    'http://cocoloco.bachatacalendar.co.uk',
    'https://cocoloco.bachatacalendar.co.uk:8443',
    'https://cocoloco.bachatacalendar.co.uk/',
    'https://x.bachatacalendar.co.uk.evil.com',
    'https://evilbachatacalendar.co.uk',
    'https://a.b.bachatacalendar.co.uk',
    'https://www.cocoloco.bachatacalendar.co.uk',
    'https://-bad.bachatacalendar.co.uk',
    'https://bad-.bachatacalendar.co.uk',
    'https://CocoLoco.bachatacalendar.co.uk',
    'https://.bachatacalendar.co.uk',
    'https://coco_loco.bachatacalendar.co.uk',
    `https://${'a'.repeat(64)}.bachatacalendar.co.uk`,
    'https://my-preview.vercel.app',
    'http://localhost:5173',
    '',
  ])('refuses %s', (origin) => {
    expect(checkoutOriginOk(origin, '')).toBe(false);
  });
});

describe('buildCheckoutBody: success/cancel URLs per origin', () => {
  const f = { typeId: 't1', quantity: 2, email: 'a@b.co', name: '' };
  it.each([
    ['https://bachatacalendar.co.uk', '/event/abc', ''],
    ['https://www.bachatacalendar.co.uk', '/event/abc', '?occurrenceId=o1'],
    ['https://cocoloco.bachatacalendar.co.uk', '/', ''],
    ['https://cocoloco.bachatacalendar.co.uk', '/2-dec', ''],
    ['https://cocoloco.bachatacalendar.co.uk', '/2-dec', '?occurrenceId=o1'],
  ])('%s on %s%s', (origin, path, search) => {
    const body = buildCheckoutBody(f, origin, cancelReturnPath(path, search));
    expect(body.success_url).toBe(`${origin}/tickets/thanks`);
    const cancel = new URL(body.cancel_url);
    expect(cancel.origin).toBe(origin);
    expect(cancel.pathname).toBe(path);
    expect(cancel.searchParams.get('tickets')).toBe('cancelled');
    // Both return paths must be SERVED on that host, never forwarded to www (per-origin storage).
    const host = cancel.host;
    expect(eventHostForwardUrl(host, cancel.pathname, cancel.search)).toBeNull();
    expect(eventHostForwardUrl(host, new URL(body.success_url).pathname, '')).toBeNull();
  });
});

describe('eventHostForwardUrl: /tickets/thanks', () => {
  it.each([
    ['cocoloco.bachatacalendar.co.uk', '/tickets/thanks', null],
    ['cocoloco.bachatacalendar.co.uk', '/tickets/thanks/', null],
    ['www.bachatacalendar.co.uk', '/tickets/thanks', null],
    ['cocoloco.bachatacalendar.co.uk', '/tickets', 'https://www.bachatacalendar.co.uk/tickets'],
    ['cocoloco.bachatacalendar.co.uk', '/tickets/thanksx', 'https://www.bachatacalendar.co.uk/tickets/thanksx'],
    ['cocoloco.bachatacalendar.co.uk', '/account/my-tickets', 'https://www.bachatacalendar.co.uk/account/my-tickets'],
  ])('%s %s -> %s', (host, path, want) => {
    expect(eventHostForwardUrl(host, path, '')).toBe(want);
  });
});
