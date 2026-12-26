// @vitest-environment jsdom
/**
 * B36: after a lost checkout reply a changed basket gets a new id, so the buyer's own hold on the
 * old one has to be named (supersedes_request_ids) or it blocks them. Only the network is faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) }, rpc: vi.fn() },
}));

type Body = Record<string, unknown> & { checkout_request_id?: string; supersedes_request_ids?: string[] };
type Reply = 'ok' | 'free' | 'completed' | 'lost' | 'offline' | string;
const ORDER = '00000000-0000-4000-8000-000000000001';
const sent: Body[] = [];
let replies: Reply[] = [];

/** A fresh page load: module memory is gone, the tab's session storage stays. */
async function load() {
  vi.resetModules();
  const api = await import('../ticketCheckoutApi');
  return (change: Partial<typeof BASE> = {}) => api.runCheckout({ ...BASE, ...change } as never, api.postTicketCheckout);
}

const BASE = { ticket_type_id: 't1', quantity: 2, buyer_email: 'a@b.co', buyer_name: 'Ana', code: 'SAVE' as string | undefined };

beforeEach(() => {
  sent.length = 0;
  replies = [];
  sessionStorage.clear();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'anon');
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body) as Body);
    const r = replies.shift() ?? 'lost';
    if (r === 'lost' || r === 'offline') throw new TypeError(r);
    const json = r === 'ok' ? { ok: true, order_id: ORDER, checkout_url: 'https://checkout.stripe.com/x', hold_expires_at: 'x' }
      : r === 'free' ? { ok: true, order_id: ORDER, free: true }
        : r === 'completed' ? { ok: false, reason: 'checkout_completed', order_id: ORDER }
          : { ok: false, reason: r };
    return { status: r === 'ok' || r === 'free' ? 200 : 409, json: async () => json };
  }));
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const id = (i: number) => sent[i].checkout_request_id as string;
const last = () => sent[sent.length - 1];
const blockStorage = () => {
  const boom = () => { throw new Error('blocked'); };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(boom);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(boom);
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(boom);
};

const CHANGES: [string, Partial<typeof BASE>][] = [
  ['changed quantity', { quantity: 1 }],
  ['changed email', { buyer_email: 'c@d.co' }],
  ['removed code', { code: undefined }],
];

describe.each<Reply>(['lost', 'offline', 'sold_out'])('first reply %s', (first) => {
  it('same basket: same id, nothing superseded', async () => {
    const buy = await load();
    replies = [first];
    await buy();
    await buy();
    expect(id(1)).toBe(id(0));
    expect(last()).not.toHaveProperty('supersedes_request_ids');
  });

  it.each(CHANGES)('%s: the old id is named, after a reload too', async (_n, change) => {
    replies = [first];
    await (await load())();
    await (await load())(change);
    expect(id(1)).not.toBe(id(0));
    expect(last().supersedes_request_ids).toEqual([id(0)]);
    await (await load())(change);
    expect(last().supersedes_request_ids).toEqual([id(0)]);
  });
});

describe('the list', () => {
  it('two changes in a row: newest last', async () => {
    const buy = await load();
    for (const quantity of [1, 2, 3]) await buy({ quantity });
    expect(last().supersedes_request_ids).toEqual([id(0), id(1)]);
  });

  it('four changes: only the last 3 are sent', async () => {
    const buy = await load();
    for (const quantity of [1, 2, 3, 4, 5]) await buy({ quantity });
    expect(last().supersedes_request_ids).toEqual([id(1), id(2), id(3)]);
  });

  it.each(['request_mismatch', 'checkout_closed'])('%s: the spent id is named on the retry', async (reason) => {
    const buy = await load();
    replies = [reason];
    await buy();
    expect(id(1)).not.toBe(id(0));
    expect(sent[1].supersedes_request_ids).toEqual([id(0)]);
  });

  it('refused twice: both spent ids are kept for the next tap', async () => {
    const buy = await load();
    replies = ['checkout_closed', 'checkout_closed'];
    await buy();
    await buy();
    expect(sent[2].supersedes_request_ids).toEqual([id(0), id(1)]);
  });

  it('holds only ids: no email, no basket', async () => {
    const buy = await load();
    await buy();
    await buy({ quantity: 1 });
    const kept = JSON.parse(sessionStorage.getItem('bc.ticketSuperseded') ?? '[]') as unknown;
    expect(kept).toEqual([id(0)]);
  });

  it('a damaged or foreign entry is never sent', async () => {
    sessionStorage.setItem('bc.ticketSuperseded', JSON.stringify(['nope', 5, ORDER, ORDER]));
    await (await load())();
    expect(last().supersedes_request_ids).toEqual([ORDER]);
  });

  it('storage blocked: kept in memory for this page', async () => {
    blockStorage();
    const buy = await load();
    await buy();
    await buy({ quantity: 1 });
    expect(last().supersedes_request_ids).toEqual([id(0)]);
  });

  it.each<Reply>(['ok', 'free', 'completed'])('success (%s) drops the list', async (win) => {
    for (const blocked of [false, true]) {
      sent.length = 0;
      sessionStorage.clear();
      if (blocked) blockStorage();
      const buy = await load();
      replies = ['lost', win, 'lost'];
      await buy({ quantity: 1 });
      await buy();
      expect(sent[1].supersedes_request_ids).toEqual([id(0)]);
      await buy();
      expect(sent[2]).not.toHaveProperty('supersedes_request_ids');
    }
  });
});
