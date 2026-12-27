// @vitest-environment jsdom
// B89: the owner can close a waiting team invite link.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const db = vi.hoisted(() => ({ rpc: vi.fn() }));
const ctx = vi.hoisted(() => ({ viewerRole: 'owner' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: db.rpc } }));
vi.mock('@/lib/featureFlags', () => ({ flags: {} }));
vi.mock('@/modules/organiser/shared/selfServeApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/shared/selfServeApi')>()),
  fetchIncomingAccessRequests: () => Promise.resolve([]),
}));
vi.mock('../../../flows/fix/JoinRequest', () => ({ JoinRequestCard: () => null }));
vi.mock('../../../team/useTeamContext', () => ({
  useTeamContext: () => ({ organiser: { id: 'org1', name: 'Page' }, organisers: [], members: [], listed: null, loading: false, failed: false, retry: () => {}, viewerRole: ctx.viewerRole }),
}));
import { R4TeamR2 } from '../R4TeamR2';
import AddSomeoneR2 from '../../../team/AddSomeoneR2';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); ctx.viewerRole = 'owner'; });

type Res = { data: unknown; error: { message: string } | null };
const ok: Res = { data: { ok: true }, error: null };
const never = () => new Promise<Res>(() => {});
const link = (id: string) => ({ invite_id: id, role: 'manager', expires_at: '2027-01-10T10:00:00Z', created_at: '2026-12-27T10:00:00Z' });

/** The server: a list of open links; `revoke` answers the close call, `reload` the later list reads. */
function server(opts: { revoke?: (id: string) => Promise<Res>; reload?: () => Promise<Res>; links?: string[] } = {}) {
  let open = opts.links ?? ['i1'];
  let reads = 0;
  db.rpc.mockImplementation((fn: string, args: { p_invite_id?: string }) => {
    if (fn === 'organiser_team_people_v1') {
      if (reads++ && opts.reload) return opts.reload();
      return Promise.resolve({ data: { people: [], pending_invites: open.map(link) }, error: null });
    }
    if (fn === 'organiser_team_invite_revoke_v1') {
      if (opts.revoke) return opts.revoke(args.p_invite_id!);
      open = open.filter((i) => i !== args.p_invite_id);
      return Promise.resolve(ok);
    }
    if (fn === 'organiser_team_invite_link_v1') return Promise.resolve({ data: { token: 't1' }, error: null });
    return Promise.resolve({ data: [], error: null });
  });
}
const calls = (fn: string) => db.rpc.mock.calls.filter((c) => c[0] === fn);
const mount = (el = <R4TeamR2 />) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const spy = vi.spyOn(client, 'invalidateQueries');
  render(<QueryClientProvider client={client}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>);
  return spy;
};
const closeBtn = () => screen.findByTestId('r4-team-r2-close') as Promise<HTMLButtonElement>;
const said = () => screen.getByTestId('r4-team-said').textContent;

describe('Team: close a waiting link', () => {
  it('success: says so, scrolls to it, and the link leaves the list', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    server(); mount();
    fireEvent.click(await closeBtn());
    await waitFor(() => expect(said()).toBe('Link closed. It no longer works.'));
    expect(scroll).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId('r4-team-r2-invite')).toBeNull());
    expect(calls('organiser_team_invite_revoke_v1')[0][1]).toEqual({ p_org: 'org1', p_invite_id: 'i1' });
  });
  it('link already used', async () => {
    server({ revoke: () => Promise.resolve({ data: null, error: { message: 'invite_used' } }) }); mount();
    fireEvent.click(await closeBtn());
    await waitFor(() => expect(said()).toBe('Someone has already used this link.'));
  });
  it('refused: failure line by the link, button works again', async () => {
    server({ revoke: () => Promise.resolve({ data: null, error: { message: 'not_owner' } }) }); mount();
    fireEvent.click(await closeBtn());
    expect((await screen.findByTestId('r4-team-r2-closeerr')).textContent?.trim()).toBe('Could not close the link. Try again.');
    expect((await closeBtn()).disabled).toBe(false);
  });
  it('hung call: gives up after 8 s with the same line', async () => {
    server({ revoke: never }); mount();
    const btn = await closeBtn();
    vi.useFakeTimers();
    fireEvent.click(btn);
    await act(() => vi.advanceTimersByTimeAsync(7999));
    expect(btn.disabled).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.getByTestId('r4-team-r2-closeerr').textContent?.trim()).toBe('Could not close the link. Try again.');
    expect((screen.getByTestId('r4-team-r2-close') as HTMLButtonElement).disabled).toBe(false);
  });
  it('hung list reload: the button frees anyway, and a second close goes through', async () => {
    server({ reload: never }); mount();
    fireEvent.click(await closeBtn());
    await waitFor(() => expect(said()).toBe('Link closed. It no longer works.'));
    await waitFor(async () => expect((await closeBtn()).disabled).toBe(false));
    fireEvent.click(await closeBtn());
    expect(calls('organiser_team_invite_revoke_v1')).toHaveLength(2);
  });
  it('double tap sends one close', async () => {
    server({ revoke: never }); mount();
    const btn = await closeBtn();
    fireEvent.click(btn); fireEvent.click(btn);
    expect(calls('organiser_team_invite_revoke_v1')).toHaveLength(1);
  });
  it.each(['manager', 'contributor', 'admin'])('no Close button for %s', async (role) => {
    ctx.viewerRole = role; server(); mount();
    await screen.findByTestId('r4-team-r2-invite');
    expect(screen.queryByTestId('r4-team-r2-close')).toBeNull();
  });
  it('closing one leaves the others', async () => {
    server({ links: ['i1', 'i2'] }); mount();
    await waitFor(() => expect(screen.getAllByTestId('r4-team-r2-close')).toHaveLength(2));
    fireEvent.click(screen.getAllByTestId('r4-team-r2-close')[0]);
    await waitFor(() => expect(screen.getAllByTestId('r4-team-r2-invite')).toHaveLength(1));
    expect(calls('organiser_team_invite_revoke_v1')).toHaveLength(1);
  });
});

describe('Add someone: a new link', () => {
  it('double tap on copy makes one link and marks the Team list stale', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    server(); const spy = mount(<AddSomeoneR2 />);
    const btn = screen.getByTestId('add-copy-link');
    fireEvent.click(btn); fireEvent.click(btn);
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ['organiser-team-r2-people', 'org1'] }));
    expect(calls('organiser_team_invite_link_v1')).toHaveLength(1);
  });
});
