// @vitest-environment jsdom
/**
 * EVERY WAY INTO THE TEACHER JOURNEY x THE SIX SITUATIONS (signed out, no signal, reload, second save, account type, switch
 * off). The props are the callers' own; the last test fails when a caller is added, moved or removed without a row here.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  flags: { teacherDancer: true, teacherWayIn: true },
  roles: vi.fn(), intent: vi.fn(), admin: vi.fn(), missing: vi.fn(),
}));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/modules/areas/home/rolesApi', () => ({ fetchMyRoles: h.roles, fetchMyRoleIntent: h.intent }));
vi.mock('@/modules/admin-organisers/adminApi', () => ({ fetchIsAdmin: h.admin }));
vi.mock('../teacherDancerApi', async (real) => ({ ...(await real<object>()), readMissingV3: h.missing }));

type Door = typeof import('../journeyDoor');
type WayIn = { name: string; file: string; way: 'add' | 'link' | 'visit'; back: string; next?: string };
let door: Door;

const WAYS: WayIn[] = [
  { name: 'dancer sign-up, Teacher ticked (J3)', file: 'src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx', way: 'add', back: '/app/welcome' },
  { name: '"Add" Teacher on Your areas and in the Switch sheet (J5)', file: 'src/modules/areas/home/useAddArea.tsx', way: 'add', back: '/account/areas' },
  { name: '"Do you teach?" on the area page (J5)', file: 'src/modules/areas/shared/useRoleHome.ts', way: 'add', back: '/account/areas' },
  { name: '"Add your styles" on /teachers (J5)', file: 'src/modules/teacher-way-in/TeachQuestionsPage.tsx', way: 'add', back: '/teachers' },
  { name: 'any-person claim link (J6)', file: 'src/modules/teacher-claim/ClaimAnyonePage.tsx', way: 'link', back: '/account/t', next: '/account/t' },
  { name: 'teacher claim link (J6), the same screens', file: 'src/modules/teacher-claim/ClaimAnyonePage.tsx', way: 'link', back: '/account/t', next: '/account/t' },
  { name: 'one link per person: Back is the link, the end goes on to the organiser pages', file: 'src/modules/teacher-claim/PersonLinkPage.tsx', way: 'link', back: '/claim/person/tok', next: '/claim/person/tok?next=pages' },
  { name: 'reminder email button (J8)', file: 'src/modules/dancer-app/screens/onboarding/FromReminder.tsx', way: 'visit', back: '/app' },
  { name: 'next visit (J4, J7, J8)', file: 'src/modules/teacher-way-in/JourneyGate.tsx', way: 'visit', back: '/' },
  { name: 'the teacher area', file: 'src/modules/teacher-way-in/JourneyFirst.tsx', way: 'visit', back: '/account/t', next: '/account/t' },
];
const TEACH_PAGE = 'src/modules/teacher-way-in/TeachPage.tsx';
const QUESTIONS = '/teach/questions';

const row = (role: string, active: boolean, complete = false) => ({ role, active, complete });
const teacher = [row('dancer', true, true), row('organiser', false), row('teacher', true), row('dj', false)];
const draft = () => JSON.parse(sessionStorage.getItem('teach.draft') ?? 'null');
const enter = (w: WayIn, uid: string | null = 'u1') => door.openJourney({ uid, way: w.way, back: w.back, next: w.next });
const type = (typed: object) => sessionStorage.setItem('teach.draft', JSON.stringify({ ...draft(), j: { ...draft().j, ...typed } }));
/** The tab is loaded again: the module memory is gone, the tab's storage stays. */
const reload = async () => { vi.resetModules(); door = await import('../journeyDoor'); };

beforeEach(async () => {
  sessionStorage.clear(); localStorage.clear();
  Object.assign(h.flags, { teacherDancer: true, teacherWayIn: true });
  h.roles.mockReset().mockResolvedValue(teacher);
  h.intent.mockReset().mockResolvedValue({ roles: ['teacher'], declined: [] });
  h.admin.mockReset().mockResolvedValue(false);
  h.missing.mockReset().mockResolvedValue(['whatsapp']);
  await reload();
});

describe.each(WAYS)('$name', (w) => {
  const today = async (uid: string | null = 'u1') => {
    expect(await enter(w, uid)).toBeNull();
    expect(draft()).toBeNull();
    expect(door.visitAsked('u1')).toBe(false);
  };
  it('opens the one journey, with its own Back and end', async () => {
    expect(await enter(w)).toBe(QUESTIONS);
    expect(draft()).toMatchObject({ uid: 'u1', back: w.back, hasRole: true });
    expect(draft().next).toBe(w.next);
    expect(door.visitAsked('u1')).toBe(true);
  });
  it('signed out: as today, nothing is read', async () => {
    await today(null);
    expect(h.roles).not.toHaveBeenCalled();
    expect(h.missing).not.toHaveBeenCalled();
  });
  it.each([['the roles read', () => h.roles.mockRejectedValue(new Error('Failed to fetch'))], ['the missing list', () => h.missing.mockRejectedValue(new Error('Failed to fetch'))]])('no signal at %s: as today, and it may ask later', async (_n, fail) => {
    fail();
    await today();
  });
  it('reload, then in again: what was typed is still there', async () => {
    await enter(w);
    type({ styles: ['Salsa'], years: '7' });
    await reload();
    expect(door.visitAsked('u1')).toBe(true);
    expect(await enter(w)).toBe(QUESTIONS);
    expect(draft().j).toMatchObject({ styles: ['Salsa'], years: '7' });
  });
  it('a second time after everything is saved: never asked again', async () => {
    await enter(w);
    sessionStorage.setItem('teach.draft', JSON.stringify({ ...draft(), q: { ...draft().q, done: { off: false } } }));
    h.missing.mockResolvedValue([]);
    expect(await enter(w)).toBeNull();
  });
  it('another account on this phone never gets the answers', async () => {
    await enter(w);
    type({ wa: '+44 7700 900123', styles: ['Salsa'] });
    expect(await enter(w, 'u2')).toBe(QUESTIONS);
    expect(draft().uid).toBe('u2');
    expect(JSON.stringify(draft())).not.toMatch(/7700|Salsa/);
  });
  it.each<[string, () => void, Record<WayIn['way'], boolean>]>([
    ['dancer, or the teacher role switched off', () => h.roles.mockResolvedValue([row('dancer', true, true), row('teacher', false)]), { add: true, link: false, visit: false }],
    ['DJ only', () => h.roles.mockResolvedValue([row('dj', true, true), row('teacher', false)]), { add: true, link: false, visit: false }],
    ['teacher and organiser, setup not finished', () => h.roles.mockResolvedValue([row('organiser', true, false), row('teacher', true)]), { add: true, link: true, visit: false }],
    ['teacher and organiser, setup finished', () => h.roles.mockResolvedValue([row('organiser', true, true), row('teacher', true)]), { add: true, link: true, visit: true }],
    ['admin who teaches', () => h.admin.mockResolvedValue(true), { add: true, link: false, visit: false }],
  ])('account type: %s', async (_n, set, asked) => {
    set();
    expect(await enter(w)).toBe(asked[w.way] ? QUESTIONS : null);
  });
  it.each<[string, () => void]>([
    ['teacherDancer off', () => { h.flags.teacherDancer = false; }],
    ['teacherWayIn off', () => { h.flags.teacherWayIn = false; }],
    ['the new database functions are not there', () => h.missing.mockResolvedValue('absent')],
  ])('%s: as today', async (_n, set) => {
    set();
    await today();
  });
});

describe('/teach itself (J1 listed, J2 new)', () => {
  const listed = { listed: true, profileId: 'p1', claimId: 'c1', name: 'Ana', city: 'Leeds' };
  const fresh = { listed: false, profileId: null, claimId: null, name: 'Ana', city: '' };
  it.each([['listed', listed], ['new', fresh]])('%s: always the questions, reads nothing, keeps what was typed on the same page', async (_n, page) => {
    expect(door.startFromTeach('u1', 'teaching', page)).toBe(QUESTIONS);
    expect(h.roles).not.toHaveBeenCalled();
    sessionStorage.setItem('teach.draft', JSON.stringify({ ...draft(), q: { ...(await import('../draft')).NO_ANSWERS } }));
    type({ styles: ['Salsa'] });
    await reload();
    door.startFromTeach('u1', 'teaching', page);
    expect(draft()).toMatchObject({ ...page, j: { styles: ['Salsa'] } });
  });
  it('switch off: the hand-off of today, and no visit mark', () => {
    h.flags.teacherDancer = false;
    expect(door.startFromTeach('u1', 'teaching', fresh)).toBe(QUESTIONS);
    expect(door.visitAsked('u1')).toBe(false);
  });
});

it('no caller skips this table', () => {
  const root = process.cwd();
  const files = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })
    .map((f) => `src/${f.replace(/\\/g, '/')}`)
    .filter((f) => /\.tsx?$/.test(f) && !/__tests__|\.test\./.test(f) && !f.endsWith('/journeyDoor.ts'));
  const callers = files.filter((f) => /\b(openJourney|startJourney|startFromTeach)\(/.test(readFileSync(join(root, f), 'utf8')));
  expect(callers.sort()).toEqual([...new Set([...WAYS.map((w) => w.file), TEACH_PAGE])].sort());
});
