import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));

import { fetchDateDetail, fetchDateDetailBatched } from '../selfServeApi';

const refusal = { code: 'P0001', message: 'viewer_role_mismatch: stated organiser but no membership of the target series' };
const asked = () => rpc.mock.calls.map(([name, args]) => `${name}:${args.p_viewer.role}`);

describe('date read by an admin who does not run the event', () => {
  beforeEach(() => { rpc.mockReset(); });

  it('single read: asks again as admin', async () => {
    rpc.mockImplementation(async (_n, args) => (args.p_viewer.role === 'admin' ? { data: {}, error: null } : { data: null, error: refusal }));
    await fetchDateDetail('d1');
    expect(asked()).toEqual(['event_view_p5:organiser', 'event_view_p5:admin']);
  });

  it('batched read: asks again as admin', async () => {
    rpc.mockImplementation(async (name) => (name === 'event_view_batch_p5'
      ? { data: [{ ok: false, error: refusal }], error: null }
      : { data: {}, error: null }));
    await fetchDateDetailBatched('d1');
    expect(asked()).toEqual(['event_view_batch_p5:organiser', 'event_view_p5:admin']);
  });

  it('someone who is not an admin still gets the refusal', async () => {
    rpc.mockResolvedValue({ data: null, error: refusal });
    await expect(fetchDateDetail('d1')).rejects.toBe(refusal);
  });
});
