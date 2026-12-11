/**
 * Pure cases of the Team dash model (no screen rendered): buildTeamDash, buildPersonSheet, removalLoses.
 * Shapes mirror the prod survey (docs/design/profile-dash/organiser-team.md).
 */
import { describe, expect, it } from 'vitest';
import type { TeamMember, TeamRole } from '@/modules/organiser/shared/teamModel';
import type { SharedTeamRow } from '@/modules/organiser/team/teamShared';
import { buildPersonSheet, buildTeamDash, removalLoses, type TeamDashInput, type TeamLoad } from '../teamDashModel';

const mem = (n: string, role: TeamRole, o: Partial<TeamMember> = {}): TeamMember => ({
  userId: `u-${n}`, personId: `p-${n}`, role, isPrimary: false, joinedAt: null, isSelf: false, email: `${n}@example.com`, displayName: `${n} Sample`, ...o,
});
const sh = (m: TeamMember, o: Partial<SharedTeamRow> = {}): SharedTeamRow => ({
  personId: m.personId ?? null, userId: m.userId, slug: null, name: m.displayName ?? null, avatarUrl: null, accessRole: m.role, isStub: false, isPublic: true, publicReason: 'public', sortKey: 1, ...o,
});
const me = mem('Sam', 'owner', { isSelf: true });
const ben = mem('Ben', 'manager');
const cara = mem('Cara', 'contributor');
const eli = mem('Eli', 'contributor');
const fay = mem('Fay', 'contributor');
const rd = (viewerRole: TeamRole, members: TeamMember[], extra: Partial<SharedTeamRow>[] = [], load: TeamLoad = 'ready'): TeamDashInput => ({
  load, viewerRole, members, listed: members.map((m, i) => sh(m, extra[i] ?? {})),
});
const TWO = rd('owner', [me, ben, cara]);
const STUB = rd('owner', [me, ben, eli], [{}, {}, { isStub: true, isPublic: false, publicReason: 'stub' }]);
const CONTRIB_VIEWER = rd('contributor', [mem('Sam', 'owner'), ben, { ...cara, isSelf: true }]);
const NO_OWNER = rd('manager', [{ ...ben, isSelf: true }, mem('Dan', 'manager'), cara]);

describe('Team dash model', () => {
  it('interim with no managers left offers no Add a manager link', () => {
    const m = buildTeamDash({ ...rd('manager', [{ ...ben, isSelf: true }, cara]), interim: true });
    expect(m.groups.find((g) => g.role === 'manager')!.add).toBeNull();
  });
  it('no owner: reasons say the page has no owner and offer Message us, never "Only the owner"', () => {
    const s = { input: NO_OWNER };
    const m = buildTeamDash(s.input);
    const dan = m.people.find((p) => p.name.startsWith('Dan'))!;
    const sheet = buildPersonSheet(dan, 'manager', s.input.members, { seat: 'manager', personId: 'p-Ben' });
    expect(sheet.remove.reason).toMatch(/no owner yet/);
    expect(sheet.remove.reason).not.toMatch(/Only the owner/);
    expect(sheet.messageUs).toBe(true);
  });
  it('with an owner, the reason still says only the owner and the owner-only "another owner" line stays for owners', () => {
    const two = [me, mem('Olu', 'owner'), ben];
    const m = buildTeamDash(rd('manager', two));
    const asMgr = buildPersonSheet(m.people.find((p) => p.name.startsWith('Olu'))!, 'manager', two, { seat: 'manager', personId: 'p-Ben' });
    expect(asMgr.remove.reason).toMatch(/Only the owner/);
    expect(asMgr.remove.reason).not.toMatch(/Owners cannot remove/);
  });
  it('a stub says it is hidden until claimed and has no public switch', () => {
    const m = buildTeamDash(STUB);
    const eliRow = m.people.find((p) => p.isStub)!;
    expect(eliRow.line).toMatch(/Not claimed yet .* until they claim it/);
    expect(buildPersonSheet(eliRow, 'owner', STUB.members, { seat: 'owner', personId: 'p-Sam' }).publicSwitch).toBeNull();
  });
  it('last owner: role locked, Leave disabled with the reason', () => {
    const s = buildPersonSheet(buildTeamDash(TWO).people.find((p) => p.isSelf)!, 'owner', TWO.members, { seat: 'owner', personId: 'p-Sam' });
    expect(s.remove.disabled).toBe(true);
    expect(s.remove.reason).toMatch(/only owner/);
    expect(s.roles.filter((r) => !r.selected).every((r) => r.disabled && r.reason)).toBe(true);
  });
  it('another owner cannot be removed; a manager cannot manage anyone; a contributor cannot be removed (RPC says not_a_member)', () => {
    const two = [me, mem('Olu', 'owner'), ben, cara];
    const m = buildTeamDash(rd('owner', two));
    const by = (n: string) => m.people.find((p) => p.name.startsWith(n))!;
    const asOwner = (n: string) => buildPersonSheet(by(n), 'owner', two, { seat: 'owner', personId: 'p-Sam' });
    expect(asOwner('Olu').remove.disabled).toBe(true);
    expect(asOwner('Cara').remove.disabled).toBe(true);
    expect(asOwner('Ben').remove.disabled).toBe(false);
    expect(asOwner('Ben').roles.find((r) => r.role === 'contributor')!.disabled).toBe(false);
    expect(asOwner('Ben').roles.find((r) => r.role === 'owner')!.disabled).toBe(true);
    const asManager = buildPersonSheet(by('Cara'), 'manager', two, { seat: 'manager', personId: 'p-Ben' });
    expect(asManager.remove.disabled).toBe(true);
    expect(asManager.roles.filter((r) => !r.selected).every((r) => r.disabled)).toBe(true);
  });

  it('leaving: an owner goes through More, a manager removes themself, the last manager cannot', () => {
    const team = [{ ...me, isSelf: false }, { ...ben, isSelf: true }];
    const m = buildTeamDash({ ...rd('manager', team) });
    expect(buildPersonSheet(m.people.find((p) => p.isSelf)!, 'manager', team, { seat: 'manager', personId: 'p-Ben' }).leaveVia).toBe('remove');
    const t2 = [me, mem('Olu', 'owner')];
    const m2 = buildTeamDash(rd('owner', t2));
    expect(buildPersonSheet(m2.people.find((p) => p.isSelf)!, 'owner', t2, { seat: 'owner', personId: 'p-Sam' }).leaveVia).toBe('more');
    const t3 = [{ ...ben, isSelf: true }];
    const m3 = buildTeamDash(rd('manager', t3));
    expect(buildPersonSheet(m3.people[0], 'manager', t3, { seat: 'manager', personId: 'p-Ben' }).remove.disabled).toBe(true);
  });

  it('roster-only people stay visible and not tappable; a failed shared read says so and never invents public lines', () => {
    const m = buildTeamDash({ load: 'ready', viewerRole: 'owner', members: [me], listed: [sh(me), { ...sh(me), personId: 'x', userId: null, name: 'Roster Only', accessRole: 'none' }] });
    expect(m.listedOnly.map((p) => p.name)).toEqual(['Roster Only']);
    expect(m.listedOnly[0].tappable).toBe(false);
    const f = buildTeamDash({ load: 'ready', viewerRole: 'owner', members: [me, ben], listed: null });
    expect(f.readNote).toBeTruthy();
    expect(f.people.every((p) => p.line === null)).toBe(true);
  });

  it('a contributor never receives an email', () => {
    const m = buildTeamDash(CONTRIB_VIEWER);
    expect(m.people.every((p) => p.email === null)).toBe(true);
  });

  it('removal copy lists what each role loses', () => {
    expect(removalLoses('manager', false).join(' ')).toMatch(/Adding people/);
    expect(removalLoses('contributor', true)).toEqual(['Seeing this page and its team']);
  });
});
