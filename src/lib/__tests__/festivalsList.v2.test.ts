import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ calls: [] as string[], results: {} as Record<string, { data: unknown; error: unknown }> }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({
    rpc: async (name: string) => {
      h.calls.push(name);
      return h.results[name];
    },
  }),
}));

const row = { event_id: 'e1', name: 'ABCD', city: 'London', start_date: '2027-02-11', starts_at: null, poster_url: null };

async function load() {
  vi.resetModules();
  return (await import('../festivalsList')).fetchPublicFestivalsList();
}

describe('fetchPublicFestivalsList v2 with v1 fallback', () => {
  beforeEach(() => {
    h.calls = [];
    h.results = {};
  });

  it('uses v2 and maps end_date', async () => {
    h.results.get_public_festivals_list_v2 = { data: [{ ...row, end_date: '2027-02-14' }], error: null };
    const out = await load();
    expect(h.calls).toEqual(['get_public_festivals_list_v2']);
    expect(out[0].end_date).toBe('2027-02-14');
  });

  it.each([
    ['PGRST202', 'x'],
    ['42883', 'x'],
    ['', 'Could not find the function public.get_public_festivals_list_v2'],
  ])('falls back to v1 once on missing function (%s)', async (code, message) => {
    h.results.get_public_festivals_list_v2 = { data: null, error: { code, message } };
    h.results.get_public_festivals_list_v1 = { data: [row], error: null };
    const out = await load();
    expect(h.calls).toEqual(['get_public_festivals_list_v2', 'get_public_festivals_list_v1']);
    expect(out[0].end_date).toBeNull();
  });

  it('throws other errors without fallback', async () => {
    h.results.get_public_festivals_list_v2 = { data: null, error: { code: '500', message: 'boom' } };
    await expect(load()).rejects.toMatchObject({ code: '500' });
    expect(h.calls).toEqual(['get_public_festivals_list_v2']);
  });
});
