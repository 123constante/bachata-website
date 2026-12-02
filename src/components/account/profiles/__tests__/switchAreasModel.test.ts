import { describe, expect, it } from 'vitest';
import { profileSides, switcherItems, type SidesFacts, type SwitcherWhere } from '@/lib/accountRouting';
import type { AreaRole, RoleRow } from '@/modules/areas/home/rolesApi';
import { sheetCards } from '../switchR4Model';

const role = (r: AreaRole, active = true): RoleRow => ({ role: r, active, complete: true });
const facts = (organisers: Array<{ id: string; name: string }>): SidesFacts => ({
  dancer: 'complete',
  areaAllowed: true,
  dancerFace: { firstName: 'Ana', avatarUrl: null },
  organisers: organisers.map((o) => ({ ...o, avatar_url: null })),
});
const sidesOf = (organisers: Array<{ id: string; name: string }> = []) => {
  const s = profileSides(facts(organisers));
  return s.status === 'ready' ? s.sides : [];
};

type Row = { name: string; where: SwitcherWhere; roles: RoleRow[] | undefined; current: string[] };
const rows: Row[] = [
  { name: 'teacher held', where: { area: 'teacher' }, roles: [role('teacher')], current: ['teacher'] },
  { name: 'dj held', where: { area: 'dj' }, roles: [role('dj')], current: ['dj'] },
  { name: 'teacher + dj held, in teacher', where: { area: 'teacher' }, roles: [role('teacher'), role('dj')], current: ['teacher'] },
  { name: 'teacher area, roles loading or failed', where: { area: 'teacher' }, roles: undefined, current: [] },
  { name: 'dj area, dj not held', where: { area: 'dj' }, roles: [role('teacher')], current: [] },
  { name: 'dancer area', where: { area: 'dancer' }, roles: [role('teacher'), role('dj')], current: ['dancer'] },
  { name: 'organiser area, named', where: { area: 'organiser', organiserId: 'b' }, roles: [role('teacher')], current: ['organiser:b'] },
];

describe('sheetCards: Teacher and DJ can be the current place', () => {
  for (const r of rows) {
    it(r.name, () => {
      const cards = sheetCards(sidesOf([{ id: 'a', name: 'Ritmo' }, { id: 'b', name: 'Salsa' }]), r.roles, r.where);
      expect(cards.filter((c) => c.current).map((c) => c.key)).toEqual(r.current);
    });
  }
  it('teacher / dj area ticks no side in switcherItems', () => {
    for (const where of [{ area: 'teacher' }, { area: 'dj' }] as SwitcherWhere[]) {
      expect(switcherItems(sidesOf([{ id: 'a', name: 'Ritmo' }]), where).some((i) => i.current)).toBe(false);
    }
  });
  it('dancer and organiser unchanged: dj-only dancer card list', () => {
    expect(sheetCards([], [role('dj')], { area: 'dancer' }).map((c) => c.key)).toEqual(['dj']);
    expect(sheetCards([], [role('dj')], { area: 'dancer' })[0].current).toBe(false);
  });
});
