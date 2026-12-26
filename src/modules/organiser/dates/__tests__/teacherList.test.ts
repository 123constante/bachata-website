import { describe, expect, it, vi } from 'vitest';
import { fetchAllTeacherRows, groupTeachers } from '../teacherList';

const h = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: async () => ({ data: h.rows, error: null }) } }));

const row = (id: string, o: Record<string, unknown>) => ({ entity_id: id, first_name: 'Ana', surname: 'Ruiz', hide_surname: false, photo_url: null, ...o });

describe('organiser teacher picker names', () => {
  it('display name wins; a row without it falls back; a hidden surname stays out', async () => {
    h.rows = [
      row('a', { display_name: 'Zeta' }),
      row('b', {}),
      row('c', { display_name: null, first_name: 'Bea', hide_surname: true }),
      row('d', { display_name: '  ', first_name: null, surname: null }),
    ];
    const out = await fetchAllTeacherRows();
    expect(out.map((r) => r.name)).toEqual(['Zeta', 'Ana Ruiz', 'Bea']);
    // Sorted by the name that shows.
    expect(groupTeachers(out, new Set(), new Set()).all.map((r) => r.name)).toEqual(['Ana Ruiz', 'Bea', 'Zeta']);
  });
});
