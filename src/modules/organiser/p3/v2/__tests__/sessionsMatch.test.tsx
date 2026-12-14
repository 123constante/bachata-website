// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ sessions: [] as unknown[], people: [] as unknown[], invites: [] as unknown[] }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  fetchDateDetail: () => new Promise(() => undefined),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-04', version: 3, editable: true, notEditableReason: null, sessions: hoisted.sessions, sessionPeople: hoisted.people }),
}));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [], listClassInvites: async () => hoisted.invites }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('../../data/sessions', async (orig) => ({ ...((await orig()) as object), useVenueRooms: () => ({ data: [] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' || k === 'organiserClassInvites' ? true : t[k as string]) }) };
});
import { NightBody } from '../NightBody';

const date = { id: 'a', occurrence_date: '2026-12-04', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const ws = { series: { id: 's1', format: 'recurring', name: 'Fridays', lifecycle_status: 'live', slug: 'fridays', default_venue_id: 'v1' }, dates: [date], program: [] } as unknown as EventWorkspace;
const stored = (id: string, type: string, title: string, extra: object = {}) => ({ series_item_id: id, type, title, start_time: '20:00:00', end_time: '21:00:00', level_keys: [], ...extra });
const line = (id: string, names: string[]) => ({ series_item_id: id, people: names.map((n) => ({ profile_id: `p-${n}`, display_name: n, role: 'teaching' })) });
const invite = (n: number, name: string, status: string, item: string, forward = false) => ({ invite_id: `i${n}`, display_name: name, program_item_id: item, added_session_id: null, forward, made_on_date: '2026-12-01', last_sent_at: null, expires_at: null, status });
const at = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><NightBody ws={ws} date={date as never} onSave={vi.fn(async () => ({ ok: true })) as never} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()} /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); hoisted.sessions = []; hoisted.people = []; hoisted.invites = []; });

describe('sessions match: night timeline and session sheet', () => {
  it('1+2: a new session has the placeholder for its type and 20:00-21:00 filled', async () => {
    hoisted.sessions = [stored('i1', 'class', 'Beginners class')];
    at();
    await waitFor(() => expect((screen.getByTestId('nb-add') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('nb-add'));
    const name = (await screen.findByLabelText('Name')) as HTMLInputElement;
    expect(name.placeholder).toBe('Beginners class');
    expect((screen.getByLabelText('Starts') as HTMLInputElement).value).toBe('20:00');
    expect((screen.getByLabelText('Ends') as HTMLInputElement).value).toBe('21:00');
    fireEvent.click(screen.getByRole('button', { name: 'Party' }));
    expect(name.placeholder).toBe('Social');
    fireEvent.click(screen.getByRole('button', { name: 'Performance' }));
    expect(name.placeholder).toBe('Beginners class');
  });
  it('3: an empty people group says nothing; a performance with no people has no Dancers label', async () => {
    hoisted.sessions = [stored('i1', 'class', 'Beginners class')];
    at();
    await waitFor(() => expect((screen.getByTestId('nb-add') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('nb-add'));
    await screen.findByLabelText('Name');
    expect(screen.queryByText('None yet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Performance' }));
    expect(screen.queryByText('Dancers')).toBeNull();
    expect(screen.getByText('The team adds performers.')).toBeTruthy();
  });
  it('4: a stored session\'s sheet title is its type, also with ctx usual', async () => {
    hoisted.sessions = [stored('i1', 'class', 'Beginners class')];
    at();
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    expect((await screen.findAllByText('Class')).some((e) => e.className.includes('title'))).toBe(true);
  });
  it('5: the chip of the teacher rows wraps and does not shrink (scoped to the sheet)', () => {
    const css = readFileSync('src/modules/organiser/p3/v2/sessionSheet.css', 'utf8');
    expect(css).toMatch(/\.ses-sheet[^{]*\.pm-chip\s*\{[^}]*max-width:\s*104px[^}]*flex:\s*none[^}]*line-height:\s*1\.2[^}]*white-space:\s*normal/);
  });
  it('6a: a block that is not on this week is struck through and shows no people', async () => {
    hoisted.sessions = [stored('i1', 'class', 'Beginners class', { removed: true })];
    hoisted.people = [line('i1', ['Ana'])];
    at();
    const b = await screen.findByTestId('nn-block');
    expect(within(b).getByText('Beginners class').style.textDecoration).toBe('line-through');
    expect(within(b).queryByText('Ana')).toBeNull();
  });
  it('6b: an invited teacher who is not in the class shows as a pill with their tag, once', async () => {
    hoisted.sessions = [stored('i1', 'class', 'Beginners class')];
    hoisted.people = [line('i1', ['Ana'])];
    hoisted.invites = [invite(1, 'Marco', 'open', 'i1'), invite(2, 'marco', 'open', 'i1'), invite(3, 'Ana', 'open', 'i1'), invite(4, 'James', 'expired', 'i1')];
    at();
    await waitFor(() => expect(screen.getAllByTestId('nb-person')).toHaveLength(3));
    const t = screen.getAllByTestId('nb-person').map((p) => p.textContent);
    expect(t).toEqual(expect.arrayContaining(['MMarcoInvited', 'JJamesExpired']));
  });
});
