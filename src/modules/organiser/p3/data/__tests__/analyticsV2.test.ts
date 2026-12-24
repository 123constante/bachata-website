import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));

import { fetchShareCode, parseShareCode, shareLinkOf } from '../analyticsV2';

describe('fetch', () => {
  beforeEach(() => rpc.mockReset());
  it('share code read', async () => {
    rpc.mockResolvedValue({ data: { share_code: 'abc', disabled: false }, error: null });
    expect(await fetchShareCode('p1')).toEqual({ code: 'abc', disabled: false });
    expect(rpc).toHaveBeenCalledWith('organiser_share_code_v1', { p_organiser_id: 'p1' });
  });
});

describe('share code', () => {
  it.each([
    [{ share_code: 'abc', disabled: false }, { code: 'abc', disabled: false }],
    [{ share_code: 'abc', disabled: true }, { code: 'abc', disabled: true }],
    [{ share_code: null, disabled: false }, { code: null, disabled: false }],
    [{ share_code: '  ' }, { code: null, disabled: false }],
    [null, { code: null, disabled: false }],
  ])('%j', (i, e) => expect(parseShareCode(i)).toEqual(e));
  it('link is the public event URL plus ?ref=', () => {
    expect(shareLinkOf('https://x.test', 'sensual-fridays', 'a b')).toBe('https://x.test/event/sensual-fridays?ref=a%20b');
  });
});
