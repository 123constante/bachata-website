/**
 * Part A: the page team read never touches is_leader (select or order).
 */
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  leaders: [] as { member_profile_id: string }[],
  limits: [] as number[],
  selects: [] as string[],
  orders: [] as string[],
  profile: null as null | { id: string; first_name: string | null; surname: string | null; display_name: string | null },
  people: [] as { id: string; first_name: string | null }[],
  peopleSelects: [] as string[],
  names: [] as unknown[],
  namesFail: false,
}));

vi.mock('@/integrations/supabase/client', () => {
  const team: Record<string, unknown> = {};
  team.select = (s: string) => {
    h.selects.push(s);
    return team;
  };
  team.eq = () => team;
  team.order = (c: string) => {
    h.orders.push(c);
    return team;
  };
  team.limit = (n: number) => {
    h.limits.push(n);
    return Promise.resolve({ data: h.leaders.slice(0, n), error: null });
  };
  const people: Record<string, unknown> = {};
  people.select = (s: string) => {
    h.peopleSelects.push(s);
    return people;
  };
  people.eq = () => people;
  people.in = () => people;
  people.is = async () => ({ data: h.people, error: null });
  people.maybeSingle = async () => ({ data: h.profile, error: null });
  const rpc = async () => (h.namesFail ? { data: null, error: { message: 'offline' } } : { data: h.names, error: null });
  return { supabase: { from: (t: string) => (t === 'organiser_team_members' ? team : people), rpc } };
});

import { fetchPageTeam } from '../invitePersonApi';

describe('fetchPageTeam', () => {
  it('never reads is_leader (select or order)', async () => {
    h.selects = [];
    h.orders = [];
    h.leaders = [];
    expect(await fetchPageTeam('o1')).toEqual([]);
    expect(h.selects).toEqual(['member_profile_id']);
    expect(h.selects.join(' ') + h.orders.join(' ')).not.toContain('is_leader');
  });

  it.each([
    ['surname shown', { surname: 'Bee', display_name: null }, 'Ana Bee'],
    ['surname hidden', { surname: null, display_name: null }, 'Ana'],
    ['names read fails', null, 'Ana'],
  ])('takes names from the public-names read: %s', async (_label, masked, expected) => {
    h.leaders = [{ member_profile_id: 'p1' }];
    h.people = [{ id: 'p1', first_name: 'Ana' }];
    h.peopleSelects = [];
    h.namesFail = masked === null;
    h.names = masked ? [{ id: 'p1', ...masked }] : [];
    expect(await fetchPageTeam('o1')).toEqual([{ id: 'p1', name: expected, firstName: 'Ana' }]);
    expect(h.peopleSelects).toEqual(['id, first_name']);
  });
});
