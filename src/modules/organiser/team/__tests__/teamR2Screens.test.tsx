// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), home: vi.fn(), link: vi.fn(), people: vi.fn(), set: vi.fn(), changes: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a), auth: {} } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me', email: 'me@x.example' }, signOut: vi.fn() }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', async () => ({ ...(await vi.importActual<object>('@/modules/organiser/shared/selfServeApi')), fetchOrganiserHome: h.home }));
vi.mock('../../p3/r4/r4TeamR2Api', async (orig) => ({
  ...(await orig<typeof import('../../p3/r4/r4TeamR2Api')>()),
  inviteLink: h.link, fetchTeamR2People: h.people, setTeamR2Switches: h.set, fetchTeamR2Changes: h.changes,
}));

import TeamFlow from '../TeamFlow';
import { flags } from '@/lib/featureFlags';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { makeRpc, mountAt, org, row } from './fixtures';

let myRole: string;
const person = (o: Record<string, unknown> = {}) => ({ userId: 'ana', profileId: null, name: 'Ana Maria', avatarUrl: null, role: 'manager', canSignIn: true, onPublic: true, isYou: false, doorUntil: null, doorExpired: false, ...o });
const routes = (
  <>
    <Route path="/account/o/team/add" element={<TeamFlow step="add" />} />
    <Route path="/account/o/team/:userId" element={<TeamFlow step="person" />} />
  </>
);
const mockFlag = (on: boolean) => { (flags as { organiserTeamR2: boolean }).organiserTeamR2 = on; };

beforeEach(() => {
  vi.clearAllMocks();
  mockFlag(true);
  myRole = 'owner';
  h.home.mockImplementation(async () => ({ today: '2026-11-25', organisers: [{ ...org('owner'), role: myRole }] }));
  h.rpc.mockImplementation(makeRpc({
    organiser_team_v1: () => ({ my_role: myRole, members: [row('me', 'owner', { is_self: true }), row('ana', 'manager', { display_name: 'Ana Maria' })] }),
    list_organiser_access_requests_v1: [], organiser_team_browse_people_v1: [], organiser_team_search_people_v1: [],
  }).rpc);
  h.link.mockResolvedValue({ token: 'tok1', expiresAt: null });
  h.people.mockResolvedValue({ people: [person()], invites: [] });
  h.changes.mockResolvedValue([]);
  h.set.mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); mockFlag(false); });

describe('AddSomeoneR2', () => {
  it('chips switch the Door and Manager blocks; no Contributor chip', async () => {
    mountAt(ORG_PATHS.teamAdd, routes);
    expect(await screen.findByTestId('add-whatsapp')).toBeTruthy();
    expect(screen.queryByText('Contributor')).toBeNull();
    fireEvent.click(screen.getByTestId('role-chip-door'));
    expect(screen.getByTestId('add-choose-night').getAttribute('href')).toContain('door-invite');
    expect(screen.queryByTestId('add-search')).toBeNull();
    fireEvent.click(screen.getByTestId('role-chip-manager'));
    expect(screen.getByTestId('add-search')).toBeTruthy();
  });
  it('hunt_w3_b89_fixed: WhatsApp then Copy give two different links, and the screen says each is for one person', async () => {
    let n = 0;
    h.link.mockImplementation(async () => { await new Promise((r) => setTimeout(r, 200)); n += 1; return { token: `tok${n}`, expiresAt: null }; });
    const tab = { opener: {} as unknown, location: { href: '' }, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    mountAt(ORG_PATHS.teamAdd, routes);
    fireEvent.click(await screen.findByTestId('add-whatsapp'));
    expect(open).toHaveBeenCalledTimes(1); // opened inside the tap, before the mint resolves
    await waitFor(() => expect(tab.location.href).toContain(encodeURIComponent('/invite/tok1')));
    expect(tab.location.href.startsWith('https://wa.me/?text=')).toBe(true);
    expect(tab.opener).toBeNull();
    fireEvent.click(screen.getByTestId('add-copy-link'));
    fireEvent.click(screen.getByTestId('add-copy-link')); // a double tap uses up one link, not two
    await screen.findByText('Link copied');
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('/invite/tok2'));
    expect(h.link).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('add-one-person').textContent).toBe('This link works for one person.');
  });
  it.each(['add-copy-link', 'add-whatsapp'])('a double tap inside one frame on %s mints one link', async (id) => {
    vi.spyOn(window, 'open').mockReturnValue({ opener: null, location: { href: '' }, close: vi.fn() } as unknown as Window);
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    mountAt(ORG_PATHS.teamAdd, routes);
    const button = await screen.findByTestId(id);
    act(() => { button.click(); button.click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(h.link).toHaveBeenCalledTimes(1);
  });
  it('a second WhatsApp tap after the screen has redrawn, while the link is still being made, mints one link', async () => {
    h.link.mockImplementation(async () => { await new Promise((r) => setTimeout(r, 200)); return { token: 'tok1', expiresAt: null }; });
    const tab = { opener: null, location: { href: '' }, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    mountAt(ORG_PATHS.teamAdd, routes);
    const button = await screen.findByTestId('add-whatsapp');
    fireEvent.click(button);
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    fireEvent.click(button);
    await waitFor(() => expect(tab.location.href).toContain('tok1'));
    expect(h.link).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledTimes(1);
  });
  it('a refused clipboard leaves the link line up until the next successful copy', async () => {
    h.link.mockResolvedValueOnce({ token: 'tok1', expiresAt: null }).mockResolvedValueOnce({ token: 'tok2', expiresAt: null }).mockRejectedValueOnce({ message: 'offline' }).mockResolvedValue({ token: 'tok4', expiresAt: null });
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('denied')).mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    mountAt(ORG_PATHS.teamAdd, routes);
    const copy = await screen.findByTestId('add-copy-link');
    const said = () => screen.getByTestId('org-announce').textContent;
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      fireEvent.click(copy);
      await waitFor(() => expect(said()).toBe('Link copied'));
      fireEvent.click(copy); // refused while the first "Link copied" timer is still running
      await waitFor(() => expect(said()).toContain('/invite/tok2'));
      await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
      expect(said()).toContain('Copy this link: ');
      fireEvent.click(copy); // this mint fails: the old link line must not be cleared
      await screen.findByTestId('add-link-error');
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(said()).toContain('/invite/tok2');
      fireEvent.click(copy);
      await waitFor(() => expect(said()).toBe('Link copied'));
    } finally { vi.useRealTimers(); }
  });
  it('two people by Copy get two different links', async () => {
    h.link.mockResolvedValueOnce({ token: 'tok1', expiresAt: null }).mockResolvedValueOnce({ token: 'tok2', expiresAt: null });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    mountAt(ORG_PATHS.teamAdd, routes);
    fireEvent.click(await screen.findByTestId('add-copy-link'));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByTestId('add-copy-link'));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(writeText.mock.calls.map((c) => String(c[0]).split('/invite/')[1])).toEqual(['tok1', 'tok2']);
  });
  it('too_many_open_links shows the plain line, keeps what was typed and never says to send a link again', async () => {
    h.link.mockRejectedValue({ message: 'too_many_open_links' });
    mountAt(ORG_PATHS.teamAdd, routes);
    fireEvent.change(await screen.findByTestId('add-search'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByTestId('add-whatsapp'));
    const line = (await screen.findByTestId('add-link-error')).textContent;
    expect(line).toContain('10 links waiting');
    expect(line).not.toContain('already sent'); // a sent link belongs to the person it went to
    expect((screen.getByTestId('add-search') as HTMLInputElement).value).toBe('Ana');
  });
  it('a refusal hides both buttons and shows the read-only reason', async () => {
    h.link.mockRejectedValue({ message: 'not_owner' });
    mountAt(ORG_PATHS.teamAdd, routes);
    fireEvent.click(await screen.findByTestId('add-whatsapp'));
    await screen.findByTestId('add-refused');
    expect(screen.queryByTestId('add-whatsapp')).toBeNull();
    expect(screen.queryByTestId('add-copy-link')).toBeNull();
  });
});

describe('PersonR2', () => {
  it('flag OFF renders today\'s Person', async () => {
    mockFlag(false);
    mountAt('/account/o/team/ana', routes);
    expect(await screen.findByTestId('person-explainer')).toBeTruthy();
    expect(h.people).not.toHaveBeenCalled();
  });
  it('owner role chip calls set_switches with p_role and unchanged switches', async () => {
    h.people.mockResolvedValue({ people: [person({ canSignIn: true, onPublic: false })], invites: [] });
    mountAt('/account/o/team/ana', routes);
    fireEvent.click(await screen.findByTestId('person-role-contributor'));
    await waitFor(() => expect(h.set).toHaveBeenCalledWith('org-1', 'ana', true, false, 'contributor'));
  });
  it('a saved switch reads the organiser home again', async () => {
    mountAt('/account/o/team/ana', routes);
    const sw = await screen.findByTestId('person-public');
    const reads = h.home.mock.calls.length;
    fireEvent.click(sw);
    await waitFor(() => expect(h.home.mock.calls.length).toBeGreaterThan(reads));
  });
  it('manager viewer sees no role chips', async () => {
    myRole = 'manager';
    mountAt('/account/o/team/ana', routes);
    await screen.findByTestId('person-signin');
    expect(screen.queryByTestId('person-role-chips')).toBeNull();
  });
  it('missing person says so', async () => {
    h.people.mockResolvedValue({ people: [], invites: [] });
    mountAt('/account/o/team/ana', routes);
    expect(await screen.findByTestId('person-missing')).toBeTruthy();
  });
});
