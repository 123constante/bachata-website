// @vitest-environment jsdom
/**
 * Page-details brief, job 2, Part A: the review fixes to the card's one-tap Save.
 * A1 a failed save keeps an old unsaved draft of the field (field, storage, bar);
 * A2 a save that never answers gives up with the network message, text kept;
 * A3 text typed in a card sheet survives a reload, never shows on the bar, and is
 *    cleared by a successful save; A4 a save that sent nothing never says "Saved at".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import type { ProfileEntity } from '@/modules/organiser/profile/profileForm';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));

import EditInPlaceLayer from '../EditInPlaceLayer';
import type { EipBridge } from '../bridge';
import { draftStorageKey, typedStorageKey } from '../draftModel';
import { organiserEntityQueryKey } from '@/modules/profile/organiserPublicProfile';

const ID = '22222222-2222-4222-8222-222222222222';
const BASE = {
  id: ID, name: 'Ritmo Latino', avatar_url: null, bio: null,
  socials: { facebook: 'https://www.facebook.com/ritmolatino', instagram: 'https://instagram.com/ritmo' },
  city_id: '11111111-1111-4111-8111-111111111111',
  instagram: 'https://instagram.com/ritmo', website: null, organisation_category: 'Dance School', founded_year: null,
  cities: { name: 'London', slug: 'london-gb' },
} as ProfileEntity;

const okRpc = () => vi.fn(async (_n: string, args: { p_patch: Record<string, unknown> }) =>
  ({ data: { profile: { ...BASE, ...args.p_patch } }, error: null }));
const failRpc = () => vi.fn(async () => ({ data: null, error: { message: 'Failed to fetch' } }));
const readSocials = vi.fn(async () => ({ ...(BASE.socials as Record<string, unknown>) }));

function Harness({ rpc, initial }: { rpc: ReturnType<typeof vi.fn>; initial: ProfileEntity }) {
  const { data: entity } = useQuery({ queryKey: organiserEntityQueryKey(ID), queryFn: async () => initial, initialData: initial, staleTime: Infinity });
  const [eip, setEip] = useState<EipBridge | null>(null);
  return (
    <div>
      {eip?.slot('card')}
      <EditInPlaceLayer organiserId={ID} entity={entity!} onBridge={setEip} client={{ rpc } as never} readSocials={readSocials} />
    </div>
  );
}

function setup(rpc: ReturnType<typeof vi.fn>, initial: ProfileEntity = BASE) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '/organisers/ritmo', element: <Harness rpc={rpc} initial={initial} /> }], { initialEntries: ['/organisers/ritmo'] });
  return render(<QueryClientProvider client={qc}><RouterProvider router={router} /></QueryClientProvider>);
}
const card = () => screen.findByTestId('eip-complete-card');
async function openFromCard(label: string) {
  fireEvent.click(within(await card()).getByRole('button', { name: label }));
  return screen.findByRole('dialog');
}
const storedDraft = () => JSON.parse(window.localStorage.getItem(draftStorageKey(ID)) ?? 'null') as { fields: Record<string, string> } | null;

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('A1: a failed one-tap Save over an old draft keeps that draft', () => {
  it.each([['refused / offline', failRpc], ['throws', () => vi.fn(async () => { throw new Error('Failed to fetch'); })]])('%s: field, storage and Save bar keep it', async (_name, make) => {
    window.localStorage.setItem(draftStorageKey(ID), JSON.stringify({ v: 1, fields: { bio: 'Old draft', name: 'Ritmo Two' } }));
    setup(make());
    expect((await screen.findByTestId('eip-bar-count')).textContent).toBe('2 changes not saved');
    const sheet = await openFromCard('Change about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'Typed now' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await within(sheet).findByTestId('eip-save-error');
    expect((within(sheet).getByRole('textbox') as HTMLTextAreaElement).value).toBe('Typed now');
    await waitFor(() => expect(screen.getByTestId('eip-bar-count').textContent).toBe('2 changes not saved'));
    expect(storedDraft()?.fields).toEqual({ bio: 'Old draft', name: 'Ritmo Two' });
  });

  it('while the call runs the old draft stays in storage (a reload mid-save loses nothing)', async () => {
    window.localStorage.setItem(draftStorageKey(ID), JSON.stringify({ v: 1, fields: { bio: 'Old draft' } }));
    let answer: (v: unknown) => void = () => {};
    const rpc = vi.fn(() => new Promise((r) => { answer = r; }));
    setup(rpc);
    const sheet = await openFromCard('Change about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'Typed now' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(storedDraft()?.fields).toEqual({ bio: 'Old draft' });
    await act(async () => { answer({ data: { profile: { ...BASE, bio: 'Typed now' } }, error: null }); });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.localStorage.getItem(draftStorageKey(ID))).toBeNull();
  });
});

describe('A2: a save that never answers', () => {
  it('gives up with the network message after the timeout; typed text kept, Cancel works again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const rpc = vi.fn(() => new Promise(() => {}));
    setup(rpc);
    const sheet = await openFromCard('Add about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'We dance.' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(await within(sheet).findByRole('button', { name: 'Saving\u2026' })).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect((await within(sheet).findByTestId('eip-save-error')).textContent).toMatch(/could not reach the server/);
    expect((within(sheet).getByRole('textbox') as HTMLTextAreaElement).value).toBe('We dance.');
    const cancel = within(sheet).getByRole('button', { name: 'Cancel' }) as HTMLButtonElement;
    expect(cancel.disabled).toBe(false);
  });

  it('a links read that never answers (Website) gives up the same way', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    readSocials.mockImplementationOnce(() => new Promise(() => {}));
    const rpc = okRpc();
    setup(rpc);
    const sheet = await openFromCard('Add website');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'ritmo.co.uk' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect((await within(sheet).findByTestId('eip-save-error')).textContent).toMatch(/could not reach the server/);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('A3: text typed in a card sheet', () => {
  it('survives a reload (and Back), never shows on the Save bar', async () => {
    const first = setup(okRpc());
    const sheet = await openFromCard('Add about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'Half typed' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByTestId('eip-bar')).toBeNull();
    first.unmount();
    setup(okRpc());
    expect(screen.queryByTestId('eip-bar')).toBeNull();
    const again = await openFromCard('Add about');
    expect((within(again).getByRole('textbox') as HTMLTextAreaElement).value).toBe('Half typed');
  });

  it('a successful save clears it', async () => {
    setup(okRpc());
    const sheet = await openFromCard('Add about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'We dance.' } });
    expect(window.localStorage.getItem(typedStorageKey(ID))).toContain('We dance.');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.localStorage.getItem(typedStorageKey(ID))).toBeNull();
  });
});

describe('A4: a save that sent nothing', () => {
  it('never claims "Saved at"', async () => {
    window.history.replaceState(null, '', '/organisers/ritmo?complete=founded_year');
    const rpc = okRpc();
    setup(rpc, { ...BASE, founded_year: 2015 } as ProfileEntity);
    const sheet = await screen.findByRole('dialog');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: '2015' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(rpc).not.toHaveBeenCalled();
    expect(screen.queryByText(/Saved at/)).toBeNull();
    expect(screen.getByText(/Nothing was saved/)).toBeTruthy();
  });
});
