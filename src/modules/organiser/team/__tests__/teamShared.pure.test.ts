/**
 * Pure cases of the shared Team model (no screen rendered): parseSharedTeam, rowSwitch, SHARED_ROLE_LABEL,
 * parsePublicTeam. Public rows == shared rows filtered by is_public; one label mapping; every disabled
 * switch carries a reason.
 */
import { describe, expect, it } from 'vitest';
import { parseSharedTeam, rowSwitch, SHARED_ROLE_LABEL, type SharedTeamRow } from '../teamShared';
import { parsePublicTeam } from '../publicTeamApi';
import { teamFromPublicRows } from '@/modules/profile/organiserTeam';

const shared = (o: Record<string, unknown>) => ({
  person_id: 'p-' + String(o.n ?? 1), user_id: null, slug: 'x', public_name: 'Person ' + String(o.n ?? 1), avatar_url: null,
  access_role: 'none', listing_label: 'listed', is_stub: false, is_public: true, public_reason: 'roster', sort_key: Number(o.n ?? 1), ...o,
});

const SHAPES: Record<string, Record<string, unknown>[]> = {
  'seat only': [shared({ n: 1, user_id: 'me', access_role: 'owner', public_reason: 'seat' })],
  'roster only': [shared({ n: 1 }), shared({ n: 2 })],
  both: [shared({ n: 1, user_id: 'me', access_role: 'owner', public_reason: 'seat' }), shared({ n: 2 })],
  'seat + roster off': [shared({ n: 1, user_id: 'me', access_role: 'owner', public_reason: 'seat' }), shared({ n: 2, is_public: false, public_reason: 'not_listed' })],
  stub: [shared({ n: 1, is_stub: true, is_public: false, public_reason: 'stub' })],
  hidden: [shared({ n: 1, is_public: false, public_reason: 'hidden' })],
  empty: [],
};

const toRow = (r: Record<string, unknown>): SharedTeamRow => parseSharedTeam([r])[0];

describe('shared team: public rows are the shared rows filtered by is_public', () => {
  for (const [name, rows] of Object.entries(SHAPES)) {
    it(name, () => {
      const parsed = parseSharedTeam(rows);
      const publicRows = parsePublicTeam(rows.filter((r) => r.is_public === true));
      const ids = teamFromPublicRows(publicRows).people.map((p) => p.personId);
      expect(ids).toEqual(parsed.filter((r) => r.isPublic).map((r) => r.personId));
    });
  }
  it('tolerates a new column and refuses a bad shape', () => {
    expect(parseSharedTeam([{ ...shared({}), brand_new: 1 }])).toHaveLength(1);
    expect(() => parseSharedTeam({})).toThrow();
    expect(() => parseSharedTeam([{ person_id: 'x' }])).toThrow();
  });
});

describe('one label mapping and a reason for every disabled switch', () => {
  it('labels', () => expect(SHARED_ROLE_LABEL).toEqual({ owner: 'Owner', manager: 'Manager', contributor: 'Contributor', none: 'Listed' }));
  const callers = { owner: { seat: 'owner' as const, personId: 'p-9' }, manager: { seat: 'manager' as const, personId: 'p-9' }, visitor: { seat: null, personId: null } };
  for (const [shape, rows] of Object.entries(SHAPES)) {
    for (const [who, caller] of Object.entries(callers)) {
      it(`${shape} / ${who}: disabled means a reason, enabled means a command`, () => {
        for (const r of rows.map(toRow)) {
          const sw = rowSwitch(r, caller);
          expect(sw.press === null).toBe(sw.reason !== null);
          expect(sw.on).toBe(r.isPublic);
        }
      });
    }
  }
  it('stub, no profile and hidden-without-rights each say why', () => {
    expect(rowSwitch(toRow(shared({ is_public: false, public_reason: 'stub' })), callers.owner).reason).toMatch(/profile/);
    expect(rowSwitch(toRow(shared({ person_id: null, is_public: false, public_reason: 'no_profile' })), callers.owner).reason).toMatch(/No dancer profile/);
    expect(rowSwitch(toRow(shared({ is_public: false, public_reason: 'hidden' })), callers.visitor).reason).toMatch(/owner or manager/);
  });
  it('a manager cannot hide an owner; an owner can; hidden offers Show', () => {
    const own = toRow(shared({ access_role: 'owner', public_reason: 'seat' }));
    expect(rowSwitch(own, callers.manager).press).toBeNull();
    expect(rowSwitch(own, callers.owner).press).toBe('hide');
    expect(rowSwitch(toRow(shared({ is_public: false, public_reason: 'hidden' })), callers.owner).press).toBe('show');
  });
});
