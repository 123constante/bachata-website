// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { SHAPES, wsRaw } from './wsFixtures';
import { L } from '../../model';
import { parseEventWorkspace } from '../../../events/eventModel';
import { mediaCommand } from '../../../events/seriesExtras';
import { detailsDraftOf, detailsPlan } from '../../data/details';

/*
 * Series pictures on the P3 Details screen (audit row 13): gallery shapes (0, 1, 2, 5, over the
 * 30 cap) x owner / not-owner x course / recurring / festival. Pins the exact command a save
 * sends (the same default_gallery upsert mediaCommand builds), or none.
 */
const rpc = vi.hoisted(() => vi.fn());
const owner = vi.hoisted(() => ({ ready: true }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, auth: {}, from: vi.fn() } }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ isPending: true, data: undefined }) }));
const upload = vi.hoisted(() => vi.fn());
vi.mock('../../../events/media', () => ({ uploadEventPicture: upload }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false }) }));
vi.mock('../../../shared/profileProgress', async (orig) => ({
  ...(await orig<typeof import('../../../shared/profileProgress')>()),
  useProfileProgress: () => ({ data: { publishReady: owner.ready, requiredLeft: [] } }),
}));
vi.mock('../../../shared/publicVenues', async (orig) => ({
  ...(await orig<typeof import('../../../shared/publicVenues')>()),
  useVenueOptions: () => ({ isPending: false, isError: false, data: [] }),
}));

import { DetailsScreen } from '../DetailsScreen';

afterEach(() => { cleanup(); rpc.mockReset(); upload.mockReset(); owner.ready = true; });

type Raw = Record<string, unknown>;
const pics = (n: number) => Array.from({ length: n }, (_, i) => `https://cdn.example/g${i + 1}.webp`);
const KINDS = { recurring: SHAPES.weekly, course: SHAPES.course, festival: SHAPES.festival } as const;
const withGallery = (shape: Raw, n: number): Raw => {
  const s = (shape.series as Raw).series as Raw;
  return { ...shape, series: { ...(shape.series as Raw), series: { ...s, gallery: pics(n) } } };
};

function show(raw: Raw) {
  const envs: Raw[] = [];
  rpc.mockImplementation(async (name: string, args: Raw) => {
    if (name === 'admin_event_workspace_p5') return { data: raw, error: null };
    if (name === 'series_scope_change_preview_v1') return { data: { dates: [{ occurrence_id: 'o-x', occurrence_date: '2026-11-06', kept_fields: [], applied_fields: [] }], totals: { dates: 1, applied: 1, kept: 0, curated_but_inherits: 0 } }, error: null }; // one future date: the save runs as before
    if (name === 'series_command_p5') { envs.push(args.p_envelope as Raw); return { data: { ok: true, new_version: 8 }, error: null }; }
    return { data: null, error: null };
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    { path: '/account/p3/events/:seriesId/details', element: <DetailsScreen /> },
    { path: '/account/p3/events/:seriesId', element: <p data-testid="p3-event">event</p> },
  ], { initialEntries: ['/account/p3/events/ser-1/details'] });
  render(<QueryClientProvider client={qc}><RouterProvider router={router} /></QueryClientProvider>);
  return envs;
}
const saveBtn = () => screen.getByTestId('p3-save') as HTMLButtonElement;

describe.each(Object.entries(KINDS))('%s', (kind, shape) => {
  describe.each([0, 1, 2, 5, 31])('%i pictures', (n) => {
    it('owner: the row shows the count; remove one sends ONE default_gallery upsert (same as mediaCommand); untouched sends nothing', async () => {
      const raw = withGallery(shape, n);
      const envs = show(raw);
      await waitFor(() => screen.getByTestId('p3-d-pictures-count'));
      expect(screen.getByTestId('p3-d-pictures-count').textContent).toBe(L.detailsPicturesCount(n));
      const open = screen.getByTestId('p3-d-pictures-open') as HTMLButtonElement;
      if (kind === 'festival') {
        expect(open.disabled).toBe(true);
        expect(screen.getByTestId('p3-d-pictures-festival').textContent).toBe(L.detailsPicturesFestival);
        return;
      }
      expect(open.textContent).toBe(n ? L.detailsPicturesEdit : `+ ${L.detailsPicturesAdd}`);
      fireEvent.click(open);
      await waitFor(() => screen.getByTestId('p3-sheet'));
      expect(screen.queryAllByTestId('p3-picture')).toHaveLength(n);
      if (n === 0) expect(screen.getByTestId('p3-pictures-empty').textContent).toBe(L.detailsPicturesEmpty);
      if (n >= 30) expect(screen.getByTestId('p3-pictures-max')).toBeTruthy();
      else expect(screen.getByTestId('p3-pictures-add')).toBeTruthy();
      expect(saveBtn().disabled).toBe(true); // untouched
      if (n === 0) return;
      fireEvent.click(screen.getAllByTestId('p3-picture-remove')[0]);
      fireEvent.click(screen.getByTestId('p3-pictures-done'));
      await act(async () => { fireEvent.click(saveBtn()); });
      await waitFor(() => expect(envs).toHaveLength(1));
      const ws = parseEventWorkspace(raw);
      expect((envs[0].command as Raw)).toEqual(mediaCommand(ws, 'default_gallery', pics(n).slice(1)));
    });
  });
});

describe('profile unfinished (not yet publish-ready)', () => {
  // F-13 b (p3-gate-retry-1): unfinished details no longer lock the screen up front; the server's gate answers at Save.
  it.each(['recurring', 'course'] as const)('%s: Pictures is open, no lock, an untouched Save sends nothing', async (kind) => {
    owner.ready = false;
    const envs = show(withGallery(KINDS[kind], 2));
    await waitFor(() => screen.getByTestId('p3-d-pictures-open'));
    expect(screen.queryByTestId('p3-details-lock')).toBeNull();
    expect((screen.getByTestId('p3-d-pictures-open') as HTMLButtonElement).disabled).toBe(false);
    expect(saveBtn().disabled).toBe(true);
    expect(envs).toHaveLength(0);
  });
});

describe('plan', () => {
  it('only the gallery changed: exactly name + default_gallery', () => {
    const ws = parseEventWorkspace(withGallery(SHAPES.weekly, 2));
    const base = detailsDraftOf(ws);
    expect(detailsPlan(base, { ...base, gallery: pics(3) })).toEqual([mediaCommand(ws, 'default_gallery', pics(3))]);
    expect(detailsPlan(base, { ...base })).toEqual([]);
  });
  it('over the cap is a problem', () => {
    const base = detailsDraftOf(parseEventWorkspace(wsRaw({}, [], [])));
    expect(detailsPlan(base, { ...base, gallery: pics(31) })).toEqual([]);
  });
});

const openSheet = async () => {
  await waitFor(() => screen.getByTestId('p3-d-pictures-open'));
  fireEvent.click(screen.getByTestId('p3-d-pictures-open'));
  await waitFor(() => screen.getByTestId('p3-sheet'));
};
const pick = (n: number) => fireEvent.change(screen.getByTestId('p3-pictures-file'), {
  target: { files: Array.from({ length: n }, (_, i) => new File(['x'], `n${i}.webp`, { type: 'image/webp' })) },
});

describe('ended / archived lock', () => {
  it.each(['ended'] as const)('%s: the row is disabled and the reason is shown', async (k) => {
    const envs = show(withGallery(SHAPES[k], 2));
    await waitFor(() => screen.getByTestId('p3-details-lock'));
    expect((screen.getByTestId('p3-d-pictures-open') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('p3-details-lock').textContent?.length).toBeGreaterThan(0);
    expect(saveBtn().disabled).toBe(true);
    expect(envs).toHaveLength(0);
  });
});

describe('gallery + description in one save', () => {
  it('sends ONE upsert: default_gallery in draft order + the description; description-only has no default_gallery', async () => {
    const envs = show(withGallery(SHAPES.weekly, 5));
    await openSheet();
    fireEvent.click(screen.getAllByTestId('p3-picture-remove')[2]);
    fireEvent.click(screen.getByTestId('p3-pictures-done'));
    const ta = document.querySelector('textarea') as HTMLTextAreaElement;
    fireEvent.change(ta, { target: { value: 'New words' } });
    await act(async () => { fireEvent.click(saveBtn()); });
    await waitFor(() => expect(envs).toHaveLength(1));
    const all = pics(5);
    const cmd = envs[0].command as { payload?: Raw } & Raw;
    const body = JSON.stringify(cmd);
    expect(body).toContain('New words');
    expect(JSON.stringify(cmd)).toContain(JSON.stringify([all[0], all[1], all[3], all[4]]));
  });
  it('description only: no default_gallery key', async () => {
    const envs = show(withGallery(SHAPES.weekly, 5));
    await waitFor(() => screen.getByTestId('p3-d-pictures-open'));
    fireEvent.change(document.querySelector('textarea') as HTMLTextAreaElement, { target: { value: 'Only words' } });
    await act(async () => { fireEvent.click(saveBtn()); });
    await waitFor(() => expect(envs).toHaveLength(1));
    expect(JSON.stringify(envs[0].command)).toContain('Only words');
    expect(JSON.stringify(envs[0].command)).not.toContain('default_gallery');
  });
});

describe('uploads', () => {
  it('a failure mid-batch keeps the pictures already added and shows the error', async () => {
    upload.mockResolvedValueOnce('https://cdn.example/new1.webp').mockRejectedValueOnce(new Error('That file is too big.'));
    const envs = show(withGallery(SHAPES.weekly, 2));
    await openSheet();
    await act(async () => { pick(3); });
    await waitFor(() => screen.getByTestId('p3-pictures-error'));
    expect(screen.getByTestId('p3-pictures-error').textContent).toBe('That file is too big.');
    expect(upload).toHaveBeenCalledTimes(2);
    expect(screen.queryAllByTestId('p3-picture')).toHaveLength(3);
    fireEvent.click(screen.getByTestId('p3-pictures-done'));
    await act(async () => { fireEvent.click(saveBtn()); });
    await waitFor(() => expect(envs).toHaveLength(1));
    expect(JSON.stringify(envs[0].command)).toContain(JSON.stringify([...pics(2), 'https://cdn.example/new1.webp']));
  });
  it('the cap slice: 29 stored + 3 picked = 1 upload, 30 pictures, the max note', async () => {
    upload.mockResolvedValue('https://cdn.example/new1.webp');
    show(withGallery(SHAPES.weekly, 29));
    await openSheet();
    await act(async () => { pick(3); });
    await waitFor(() => screen.getByTestId('p3-pictures-max'));
    expect(upload).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByTestId('p3-picture')).toHaveLength(30);
  });
  it('Done and Close are disabled while an upload is in flight', async () => {
    let finish: (u: string) => void = () => {};
    upload.mockImplementation(() => new Promise<string>((r) => { finish = r; }));
    show(withGallery(SHAPES.weekly, 2));
    await openSheet();
    await act(async () => { pick(1); });
    await waitFor(() => expect((screen.getByTestId('p3-pictures-add') as HTMLButtonElement).textContent).toBe(L.detailsUploading));
    expect((screen.getByTestId('p3-pictures-done') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByText('Close') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { finish('https://cdn.example/new1.webp'); });
    await waitFor(() => expect((screen.getByTestId('p3-pictures-done') as HTMLButtonElement).disabled).toBe(false));
    expect((screen.getByText('Close') as HTMLButtonElement).disabled).toBe(false);
  });
});
