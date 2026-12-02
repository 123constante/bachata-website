// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { TeamMember } from '@/modules/organiser/shared/teamModel';

const h = vi.hoisted(() => ({
  ctx: {} as Record<string, unknown>, seat: 'owner' as string | null, requests: vi.fn(), invites: vi.fn(),
  people: vi.fn(), changes: vi.fn(), set: vi.fn(),
}));
vi.mock('@/modules/organiser/shared/selfServeApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/shared/selfServeApi')>()), fetchIncomingAccessRequests: h.requests,
}));
vi.mock('../r4InvitedApi', async (orig) => ({ ...(await orig<typeof import('../r4InvitedApi')>()), fetchInvitesSent: h.invites }));
vi.mock('../r4TeamR2Api', async (orig) => ({
  ...(await orig<typeof import('../r4TeamR2Api')>()), fetchTeamR2People: h.people, fetchTeamR2Changes: h.changes, setTeamR2Switches: h.set,
}));
vi.mock('@/modules/organiser/shared/useSeatKind', () => ({
  useSeatState: () => ({ seat: h.seat, known: h.seat !== null, failed: false, retry: () => {} }),
}));
vi.mock('../../../team/useTeamContext', () => ({ useTeamContext: () => h.ctx }));
vi.mock('../../../flows/fix/JoinRequest', () => ({ JoinRequestCard: () => <div data-testid="join-card" /> }));
import { flags } from '@/lib/featureFlags';
import { R4Team } from '../R4Team';
import { R4TeamR2 } from '../R4TeamR2';

const f = flags as unknown as { organiserLookYou: boolean; organiserTeamR2: boolean };
const member = (userId: string, role: TeamMember['role'], o: Partial<TeamMember> = {}): TeamMember => ({
  userId, role, isPrimary: role === 'owner', joinedAt: null, isSelf: false, email: `${userId}@x.example`, displayName: userId, ...o,
});
const base = (o: Record<string, unknown> = {}) => ({
  organiser: { id: 'org1', name: 'Ritmo' }, members: [member('me', 'owner', { isSelf: true })], listed: null,
  viewerRole: 'owner', loading: false, failed: false, retry: () => {}, ...o,
});
const person = (userId: string, role = 'manager') => ({ userId, profileId: null, name: userId, avatarUrl: null, role, canSignIn: true, onPublic: true, isYou: userId === 'me', doorUntil: null, doorExpired: false });

beforeEach(() => {
  h.seat = 'owner';
  h.requests.mockResolvedValue([]);
  h.invites.mockResolvedValue({ ok: true, rows: [] });
  h.people.mockResolvedValue({ people: [person('me', 'owner')], invites: [] });
  h.changes.mockResolvedValue([]);
});
afterEach(() => { cleanup(); f.organiserLookYou = false; f.organiserTeamR2 = false; vi.clearAllMocks(); });

async function mount(R2: boolean, on: boolean, ctx: Record<string, unknown>, ready = R2 ? 'r4-team-r2' : 'r4-team') {
  f.organiserLookYou = on; f.organiserTeamR2 = R2; h.ctx = ctx;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const out = render(<QueryClientProvider client={client}><MemoryRouter>{R2 ? <R4TeamR2 /> : <R4Team />}</MemoryRouter></QueryClientProvider>);
  await screen.findByTestId(ready);
  await new Promise((r) => setTimeout(r, 20));
  return out.container;
}
/** On-markup with the look's two additions taken away must equal the off-markup. */
const stripLook = (c: Element) => {
  const d = c.cloneNode(true) as Element;
  d.querySelectorAll('[data-testid="team-look-count"]').forEach((n) => n.remove());
  d.querySelectorAll('.team-look').forEach((n) => { n.classList.remove('team-look'); if (!n.getAttribute('class')) n.removeAttribute('class'); });
  return d.innerHTML.replace(/ id="[^"]*"/g, '').replace(/ aria-(labelledby|describedby)="[^"]*"/g, '');
};
const clean = (c: Element) => c.innerHTML.replace(/ id="[^"]*"/g, '').replace(/ aria-(labelledby|describedby)="[^"]*"/g, '');

const three = [member('me', 'owner', { isSelf: true }), member('ana', 'manager'), member('leo', 'contributor')];
const req = { requestId: 'q1', userId: 'u9', requesterEmail: 'new@x.example', message: null, createdAt: '2026-11-20T10:00:00Z' };

describe('R4Team list (R2 off)', () => {
  const faces: [string, Record<string, unknown>, string, () => void][] = [
    ['just you', base(), 'r4-team', () => {}],
    ['3 people', base({ members: three }), 'r4-team', () => {}],
    ['owner seat', base({ members: three }), 'r4-team', () => { h.seat = 'owner'; }],
    ['non-owner seat', base({ members: three, viewerRole: 'contributor' }), 'r4-team', () => { h.seat = 'contributor'; }],
    ['join request', base({ members: three }), 'r4-team-waiting', () => { h.requests.mockResolvedValue([req]); }],
    ['waiting invite', base({ members: three }), 'r4-team-invited', () => { h.invites.mockResolvedValue({ ok: true, rows: [{ id: 'i1', kind: 'team', role: 'manager', label: 'Sam', sentAt: '2026-11-20T10:00:00Z', expiresAt: '2026-12-20T10:00:00Z' }] }); }],
    ['failed load', base({ failed: true }), 'r4-team-error', () => {}],
    ['no page', base({ organiser: null, members: [] }), 'r4-team-nopage', () => {}],
  ];
  it.each(faces)('flag off is the markup of main, flag on adds only the class: %s', async (name, ctx, ready, setup) => {
    setup();
    const off = clean(await mount(false, false, ctx, ready));
    expect(off).not.toContain('team-look');
    cleanup();
    const on = await mount(false, true, ctx, ready);
    expect(stripLook(on)).toBe(off);
    if (ready === 'r4-team') expect(on.querySelector('[data-testid="r4-team"]')?.classList.contains('team-look')).toBe(true);
  });
  it('flag on shows the people count as the big number and keeps the one Add button', async () => {
    const c = await mount(false, true, base({ members: three }));
    expect(c.querySelector('[data-testid="team-look-count"]')?.textContent).toContain('3');
    expect(c.querySelector('[data-testid="team-look-count"]')?.textContent).toContain('people on your team');
    expect(screen.getAllByTestId('r4-team-add')).toHaveLength(1);
  });
  it('just you says "1 person on your team"', async () => {
    const c = await mount(false, true, base());
    expect(c.querySelector('[data-testid="team-look-count"]')?.textContent).toBe('1 person on your team');
  });
  it('flag off has no count', async () => {
    const c = await mount(false, false, base({ members: three }));
    expect(c.querySelector('[data-testid="team-look-count"]')).toBeNull();
  });
  it('keeps the join request, the door invite link and Waiting heading with the flag on', async () => {
    h.requests.mockResolvedValue([req]);
    await mount(false, true, base({ members: three }), 'r4-team-waiting');
    expect(screen.getByRole('heading', { name: /Waiting to join \(1\)/ })).toBeTruthy();
    fireEvent.click(screen.getByTestId('r4-team-waiting-row'));
    expect(await screen.findByTestId('join-card')).toBeTruthy();
    expect(screen.getByTestId('r4-team-door-invite')).toBeTruthy();
  });
  it('failed load keeps its retry with the flag on', async () => {
    await mount(false, true, base({ failed: true }), 'r4-team-error');
    expect(screen.getByTestId('r4-team-retry')).toBeTruthy();
  });
});

describe('R4TeamR2 list (R2 on)', () => {
  const people3 = { people: [person('me', 'owner'), person('ana'), person('leo', 'door')], invites: [] };
  it.each([
    ['just you', base(), null],
    ['3 people', base({ members: three }), people3],
    ['non-owner seat', base({ members: three, viewerRole: 'manager' }), people3],
    ['waiting invite', base(), { people: [person('me', 'owner')], invites: [{ expiresAt: '2026-12-20T10:00:00Z' }] }],
    ['join request', base(), null],
  ])('flag off is the markup of main, flag on adds only the class: %s', async (name, ctx, ppl) => {
    if (ppl) h.people.mockResolvedValue(ppl);
    if (name === 'join request') h.requests.mockResolvedValue([req]);
    const off = clean(await mount(true, false, ctx));
    cleanup();
    const on = await mount(true, true, ctx, 'r4-team-r2');
    expect(on.querySelector('[data-testid="r4-team-r2"]')?.classList.contains('team-look')).toBe(true);
    expect(stripLook(on)).toBe(off);
  });
  it('flag on shows the count of people and keeps Add someone', async () => {
    h.people.mockResolvedValue(people3);
    const c = await mount(true, true, base({ members: three }), 'r4-team-r2');
    expect(c.querySelector('[data-testid="team-look-count"]')?.textContent).toBe('3 people on your team');
    expect(screen.getAllByTestId('r4-team-r2-add')).toHaveLength(1);
  });
  it('failed load is unchanged (no class) with the flag on', async () => {
    h.people.mockRejectedValue(new Error('x'));
    const c = await mount(true, true, base(), 'r4-team-r2-error');
    expect(c.querySelector('[data-testid="team-look-count"]')).toBeNull();
    expect(screen.getByTestId('r4-team-r2-retry')).toBeTruthy();
  });
  it('removing someone keeps the confirm and the saved error line with the flag on', async () => {
    h.people.mockResolvedValue(people3);
    h.set.mockRejectedValue({ message: 'network down' });
    await mount(true, true, base({ members: three }), 'r4-team-r2');
    const pub = screen.getAllByTestId('r4-team-r2-public')[1];
    fireEvent.click(pub);
    await waitFor(() => expect(h.set).toHaveBeenCalled());
    expect((await screen.findAllByTestId('r4-team-r2-rowerr'))[0].textContent).toBe('Could not save. Try again.');
  });
});
