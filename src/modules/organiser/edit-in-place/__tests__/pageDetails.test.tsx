// @vitest-environment jsdom
/**
 * Page-details brief (job 1): the "Complete your page" card, its light sheet and
 * the one-tap Save. The fake server below behaves like organiser_profile_update_p5_v1:
 * a key absent from the patch is left alone, and `socials` is replaced whole.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import type { ProfileEntity } from '@/modules/organiser/profile/profileForm';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));

import EditInPlaceLayer from '../EditInPlaceLayer';
import type { EipBridge } from '../bridge';
import { draftStorageKey, oneFieldPatch, saveOneField, type OneTapField } from '../draftModel';
import { PAGE_DETAILS, pageDetails } from '../missingDetails';
import { organiserEntityQueryKey } from '@/modules/profile/organiserPublicProfile';

const ID = '22222222-2222-4222-8222-222222222222';
const BASE: ProfileEntity = {
  id: ID, name: 'Ritmo Latino', avatar_url: null, bio: null,
  socials: { facebook: 'https://www.facebook.com/ritmolatino', instagram: 'https://instagram.com/ritmo', whatsapp: 'https://wa.me/447700900000' },
  city_id: '11111111-1111-4111-8111-111111111111',
  instagram: 'https://instagram.com/ritmo', website: null, organisation_category: 'Dance School', founded_year: null,
  cities: { name: 'London', slug: 'london-gb' },
} as ProfileEntity;
const FULL = { ...BASE, avatar_url: 'https://x.supabase.co/storage/v1/object/public/organiser-photos/a.webp', bio: 'We dance.', founded_year: 2015, website: 'https://ritmo.co.uk' } as ProfileEntity;

let server: Record<string, unknown>;
/** The RPC's own rule: absent keys untouched; socials replaced whole. */
const fakeRpc = () => vi.fn(async (_n: string, args: { p_patch: Record<string, unknown> }) => {
  for (const [k, v] of Object.entries(args.p_patch)) server[k] = v;
  return { data: { changed_keys: Object.keys(args.p_patch), profile: { ...server } }, error: null };
});
const readSocials = vi.fn(async () => ({ ...(server.socials as Record<string, unknown>) }));

beforeEach(() => {
  server = { ...BASE };
  readSocials.mockClear();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});
afterEach(cleanup);

describe('saveOneField: ONLY the typed key goes out', () => {
  const cases: Array<[OneTapField, string, Record<string, unknown>]> = [
    ['founded_year', '2019', { founded_year: 2019 }],
    ['bio', '  We dance on Tuesdays. ', { bio: 'We dance on Tuesdays.' }],
    ['avatar_url', 'https://x.supabase.co/p.webp', { avatar_url: 'https://x.supabase.co/p.webp' }],
    // socials: every current link (read from the server, whatsapp included) plus the change.
    ['website', 'ritmo.co.uk', { website: 'https://ritmo.co.uk', socials: { facebook: 'https://www.facebook.com/ritmolatino', instagram: 'https://instagram.com/ritmo', whatsapp: 'https://wa.me/447700900000', website: 'https://ritmo.co.uk' } }],
    ['instagram', 'https://instagram.com/newritmo', { instagram: 'https://instagram.com/newritmo', socials: { facebook: 'https://www.facebook.com/ritmolatino', instagram: 'https://instagram.com/newritmo', whatsapp: 'https://wa.me/447700900000' } }],
  ];
  it.each(cases)('%s', async (field, value, patch) => {
    const rpc = fakeRpc();
    const out = await saveOneField({ rpc } as never, ID, BASE, field, value, readSocials);
    expect(out.kind).toBe('saved');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][1]).toEqual({ p_organiser_id: ID, p_patch: patch });
    expect(readSocials).toHaveBeenCalledTimes(field === 'website' || field === 'instagram' ? 1 : 0);
  });

  it('a value the page already shows sends nothing; a bad value never reaches the server', async () => {
    const rpc = fakeRpc();
    expect((await saveOneField({ rpc } as never, ID, FULL, 'founded_year', '2015', readSocials)).kind).toBe('nothing');
    expect((await saveOneField({ rpc } as never, ID, BASE, 'founded_year', '1700', readSocials)).kind).toBe('refused');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('a failed links read sends nothing', async () => {
    const rpc = fakeRpc();
    const out = await saveOneField({ rpc } as never, ID, BASE, 'website', 'ritmo.co.uk', async () => { throw new Error('Failed to fetch'); });
    expect(out.kind).toBe('network');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('two people, stale caches, different fields one after the other: both survive, no link is blanked', async () => {
    const rpc = fakeRpc();
    // Both opened the page before either saved: the same stale BASE.
    await saveOneField({ rpc } as never, ID, BASE, 'founded_year', '2019', readSocials);
    await saveOneField({ rpc } as never, ID, BASE, 'bio', 'We dance.', readSocials);
    await saveOneField({ rpc } as never, ID, BASE, 'website', 'ritmo.co.uk', readSocials);
    await saveOneField({ rpc } as never, ID, BASE, 'instagram', '@newritmo', readSocials);
    expect(server.founded_year).toBe(2019);
    expect(server.bio).toBe('We dance.');
    expect(server.website).toBe('https://ritmo.co.uk');
    expect(server.socials).toMatchObject({ facebook: 'https://www.facebook.com/ritmolatino', website: 'https://ritmo.co.uk', whatsapp: 'https://wa.me/447700900000' });
    expect((server.socials as Record<string, unknown>).instagram).toBe(server.instagram);
  });

  it('oneFieldPatch never carries another field', () => {
    for (const p of PAGE_DETAILS) {
      const keys = Object.keys(oneFieldPatch(BASE, p.key as OneTapField, 'x', {}));
      expect(keys.filter((k) => k !== p.key && k !== 'socials')).toEqual([]);
    }
  });
});

describe('pageDetails: the ONE missing list', () => {
  it.each([
    ['most missing', BASE, true, 4],
    ['only website missing', { ...FULL, website: null }, false, 1],
    ['all filled', FULL, false, 0],
    ['one missing (About)', { ...FULL, bio: null }, true, 1],
  ] as const)('%s', (_n, entity, show, rows) => {
    const m = pageDetails(entity as ProfileEntity);
    expect(m.show).toBe(show);
    expect(m.rows).toHaveLength(rows);
    expect(m.total).toBe(5);
  });
});

// ---- the layer, through the card ---------------------------------------------------------

function Harness({ rpc, initial, uploadPhoto }: { rpc: ReturnType<typeof vi.fn>; initial: ProfileEntity; uploadPhoto?: (id: string, f: File) => Promise<string> }) {
  const { data: entity } = useQuery({ queryKey: organiserEntityQueryKey(ID), queryFn: async () => ({ ...initial, ...server }) as ProfileEntity, initialData: initial, staleTime: Infinity });
  const [eip, setEip] = useState<EipBridge | null>(null);
  const ep = { ...entity, ...(eip?.overlay ?? {}) } as ProfileEntity;
  return (
    <div>
      {eip?.slot('card')}
      <p data-testid="bio">{ep.bio ?? ''}</p>
      {eip?.slot('about')}
      <EditInPlaceLayer organiserId={ID} entity={entity!} onBridge={setEip} client={{ rpc } as never} uploadPhoto={uploadPhoto} readSocials={readSocials} />
    </div>
  );
}

function setup(initial: ProfileEntity = BASE, rpc: ReturnType<typeof vi.fn> = fakeRpc(), uploadPhoto?: (id: string, f: File) => Promise<string>) {
  server = { ...initial };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '/organisers/ritmo', element: <Harness rpc={rpc} initial={initial} uploadPhoto={uploadPhoto} /> }], { initialEntries: ['/organisers/ritmo'] });
  render(<QueryClientProvider client={qc}><RouterProvider router={router} /></QueryClientProvider>);
  return { rpc };
}
const saves = (rpc: ReturnType<typeof vi.fn>) => rpc.mock.calls.filter(([n]) => n === 'organiser_profile_update_p5_v1');
const card = () => screen.findByTestId('eip-complete-card');
async function openFromCard(label: string) {
  fireEvent.click(within(await card()).getByRole('button', { name: label }));
  return screen.findByRole('dialog');
}

describe('the card and its light sheet', () => {
  it('hidden on arrival when only Website is missing, and when all filled', async () => {
    setup({ ...FULL, website: null });
    await waitFor(() => expect(document.querySelector('[data-eip-pencil="bio"]')).toBeTruthy());
    expect(screen.queryByTestId('eip-complete-card')).toBeNull();
    expect(screen.queryByText('Your page is complete.')).toBeNull();
    cleanup();
    setup(FULL);
    await waitFor(() => expect(document.querySelector('[data-eip-pencil="bio"]')).toBeTruthy());
    expect(screen.queryByTestId('eip-complete-card')).toBeNull();
  });

  it('heading, "N of 5 done", a bar segment per detail; the sheet is light with Save off while empty', async () => {
    setup();
    const c = await card();
    expect(within(c).getByTestId('eip-card-progress').textContent).toBe('1 of 5 done');
    expect(c.querySelectorAll('.pd-meter i')).toHaveLength(5);
    const sheet = await openFromCard('Add year started');
    expect(sheet.getAttribute('data-tone')).toBe('light');
    const save = within(sheet).getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: '2019' } });
    expect(save.disabled).toBe(false);
  });

  it('Save sends only that field, closes, and the card drops it with no draft and no bar', async () => {
    const { rpc } = setup();
    const sheet = await openFromCard('Add year started');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: '2019' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(saves(rpc)).toHaveLength(1);
    expect(saves(rpc)[0][1].p_patch).toEqual({ founded_year: 2019 });
    await waitFor(async () => expect(within(await card()).getByTestId('eip-card-progress').textContent).toBe('2 of 5 done'));
    expect(within(await card()).queryByRole('button', { name: 'Add year started' })).toBeNull();
    expect(screen.queryByTestId('eip-bar')).toBeNull();
  });

  it('failed save: error box, sheet stays open, typed text kept', async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { message: 'Failed to fetch' } }));
    setup(BASE, rpc);
    const sheet = await openFromCard('Add about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'We dance on Tuesdays.' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect((await within(sheet).findByTestId('eip-save-error')).textContent).toMatch(/could not reach the server/);
    expect(screen.getByRole('dialog')).toBe(sheet);
    expect((within(sheet).getByRole('textbox') as HTMLTextAreaElement).value).toBe('We dance on Tuesdays.');
  });

  it('photo uploaded but save fails: the retry does not upload again', async () => {
    let fail = true;
    const rpc = vi.fn(async (_n: string, args: { p_patch: Record<string, unknown> }) => {
      if (fail) return { data: null, error: { message: 'Failed to fetch' } };
      Object.assign(server, args.p_patch);
      return { data: { profile: { ...server } }, error: null };
    });
    const upload = vi.fn(async () => 'https://x.supabase.co/storage/v1/object/public/organiser-photos/p.webp');
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    setup(BASE, rpc, upload);
    const sheet = await openFromCard('Add organisation logo');
    fireEvent.change(sheet.querySelector('input[type="file"]')!, { target: { files: [new File([new Uint8Array([1])], 'a.jpg', { type: 'image/jpeg' })] } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await within(sheet).findByTestId('eip-save-error');
    fail = false;
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(upload).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('Cancel closes; typed About text is there on reopening; nothing sent', async () => {
    const { rpc } = setup();
    let sheet = await openFromCard('Add about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'Half typed' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    sheet = await openFromCard('Add about');
    expect((within(sheet).getByRole('textbox') as HTMLTextAreaElement).value).toBe('Half typed');
    expect(saves(rpc)).toHaveLength(0);
  });

  it('old unsaved draft of the same field: the typed value wins and the Save bar clears for it', async () => {
    window.localStorage.setItem(draftStorageKey(ID), JSON.stringify({ v: 1, fields: { bio: 'Old draft' } }));
    const { rpc } = setup();
    expect((await screen.findByTestId('eip-bar-count')).textContent).toBe('1 change not saved');
    const sheet = await openFromCard('Change about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'Typed now' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(saves(rpc)[0][1].p_patch).toEqual({ bio: 'Typed now' });
    await waitFor(() => expect(screen.queryByTestId('eip-bar')).toBeNull());
    expect(window.localStorage.getItem(draftStorageKey(ID))).toBeNull();
  });

  it('saving the last needed field with only Website left keeps the card with Website; all saved says complete', async () => {
    setup({ ...FULL, bio: null, website: null });
    let sheet = await openFromCard('Add about');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'We dance.' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const c = await card();
    await waitFor(() => expect(within(c).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Add website']));
    expect(within(c).getByText('Optional')).toBeTruthy();
    sheet = await openFromCard('Add website');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'ritmo.co.uk' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Your page is complete.')).toBeTruthy();
  });

  it('pencils keep the dark sheet with Done', async () => {
    setup();
    await waitFor(() => expect(document.querySelector('[data-eip-pencil="bio"]')).toBeTruthy());
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-eip-pencil="bio"]')!);
    const sheet = await screen.findByRole('dialog');
    expect(sheet.getAttribute('data-tone')).toBe('dark');
    expect(within(sheet).getByRole('button', { name: 'Done' })).toBeTruthy();
  });

  it('a field link (?complete=bio) opens that field\'s light sheet; #complete-your-page anchors the card', async () => {
    window.history.replaceState(null, '', '/organisers/ritmo?complete=bio#complete-your-page');
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    setup();
    const sheet = await screen.findByRole('dialog', { name: 'About' });
    expect(sheet.getAttribute('data-tone')).toBe('light');
    expect((await card()).closest('#complete-your-page')).toBeTruthy();
    await waitFor(() => expect(scroll).toHaveBeenCalled());
  });
});
