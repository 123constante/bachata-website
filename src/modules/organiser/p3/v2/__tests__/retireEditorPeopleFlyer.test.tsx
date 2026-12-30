// @vitest-environment jsdom
// Admin adds a teacher or DJ by name (B) and the flyer pasted in the admin app (I): each save works, is refused, has no signal, is tapped twice.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ rpc: vi.fn(), upload: vi.fn(), detail: vi.fn(), admin: true, found: [] as { id: string; name: string; sublabel: string; avatarUrl: null }[], pages: [] as string[], asked: [] as string[][] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, from: () => ({ select: () => ({ in: async (_c: string, ids: string[]) => { h.asked.push(ids); return { data: ids.filter((i) => h.pages.includes(i)).map((id) => ({ id })), error: null }; } }) }) } }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: false }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: h.upload }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), fetchDateDetail: h.detail }));
vi.mock('../../../dates/peoplePicker', async (orig) => ({ ...((await orig()) as object), searchPickerRows: vi.fn(async () => h.found), browsePickerRows: vi.fn(async () => []) }));
vi.mock('../TeamPickerScreen', async () => ({ TeamPickerScreen: (await import('../PeoplePickerScreen')).PeoplePickerScreen }));
vi.mock('../../../dates/teacherList', async (orig) => ({ ...((await orig()) as object), fetchAllTeacherRows: vi.fn(async () => []) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (['organiserPeoplePicker', 'organiserP3', 'organiserMatchEventPage'].includes(k as string) ? true : t[k as string]) }) };
});
import { PeopleGroup } from '../PeopleGroup';
import { PastedFlyer, PastedForCreate } from '../PastedFlyerSheet';
import { PASTED_MAX_BYTES, PASTED_WAIT_MS, flyerFileOf, useTakePasted } from '../pastedFlyer';
import { PersonChip } from '@/modules/event-page/bento/blocks/schedule/PersonChip';

const Where = () => <span data-testid="where">{useLocation().search}</span>;
const show = (el: JSX.Element, url = '/e?pasted=1') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[url]}><Where />{el}</MemoryRouter></QueryClientProvider>,
);
const setOpener = (v: unknown) => Object.defineProperty(window, 'opener', { value: v, configurable: true, writable: true });

beforeEach(() => {
  h.rpc.mockReset(); h.upload.mockReset().mockResolvedValue('https://x/new.jpg'); h.detail.mockReset().mockResolvedValue({ coverImageOverride: null });
  h.admin = true; h.found = []; h.pages = []; h.asked = [];
  URL.createObjectURL = vi.fn(() => 'blob:new'); URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); vi.useRealTimers(); setOpener(null); });

describe('add a teacher or DJ by name', () => {
  const onAdd = vi.fn();
  const group = async (name: string, role: 'teaching' | 'djing' = 'teaching') => {
    onAdd.mockReset();
    show(<PeopleGroup label="Teachers" role={role} look="match" people={[]} onIds={new Set()} onAdd={onAdd} onRemove={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('Teachers add'));
    fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: name } });
  };
  const row = () => screen.findByTestId('picker-add-row') as Promise<HTMLButtonElement>;
  const args = (n = 0) => h.rpc.mock.calls[n][1] as { p_role: string; p_name: string; p_request_id: string; p_confirm_same_name: boolean };

  it('added: sent once, joins the line-up as a picked result does', async () => {
    h.rpc.mockResolvedValue({ data: { status: 'added', profile_id: 'n1', name: 'Ana Lopez' }, error: null });
    await group(' Ana Lopez ');
    const b = await row();
    expect(b.textContent).toContain('+ Add \u201cAna Lopez\u201d as a new teacher');
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ id: 'n1', name: 'Ana Lopez' }));
    expect(h.rpc).toHaveBeenCalledTimes(1);
    expect(h.rpc.mock.calls[0][0]).toBe('admin_add_named_person_v1');
    expect(args()).toMatchObject({ p_role: 'teaching', p_name: 'Ana Lopez', p_confirm_same_name: false });
    expect(args().p_request_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.queryByTestId('people-picker')).toBeNull();
  });

  it('a DJ goes with the DJ role', async () => {
    h.rpc.mockResolvedValue({ data: { status: 'added', profile_id: 'n2', name: 'DJ Marlon' }, error: null });
    await group('DJ Marlon', 'djing');
    expect((await row()).textContent).toContain('as a new DJ');
    fireEvent.click(await row());
    await waitFor(() => expect(args().p_role).toBe('djing'));
  });

  it('refused, then no signal, then added: the name stays and every try carries the same id', async () => {
    h.rpc.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'permission_denied: admin only' } })
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ data: { status: 'added', profile_id: 'n3', name: 'Bo Ray' }, error: null });
    await group('Bo Ray');
    fireEvent.click(await row());
    expect(await screen.findByText('Could not add them. The name is still here. Tap to try again.')).toBeTruthy();
    fireEvent.click(await row());
    expect(await screen.findByText('No signal. The name is still here.')).toBeTruthy();
    expect((screen.getByLabelText('Search by name') as HTMLInputElement).value).toBe('Bo Ray');
    fireEvent.click(await row());
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(new Set([0, 1, 2].map((n) => args(n).p_request_id)).size).toBe(1);
  });

  it('a failure is not shown on another name', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: 'x' } });
    await group('Cy One');
    fireEvent.click(await row());
    await screen.findByText(/Could not add them/);
    fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: 'Cy Two' } });
    await row();
    expect(screen.queryByText(/Could not add them/)).toBeNull();
  });

  it('the search already shows the name: first tap asks, second tap sends the confirmation', async () => {
    h.found = [{ id: 'c1', name: 'Carlos Ruiz', sublabel: '', avatarUrl: null }];
    h.rpc.mockResolvedValue({ data: { status: 'added', profile_id: 'n4', name: 'Carlos Ruiz' }, error: null });
    await group('Carlos Ruiz');
    fireEvent.click(await row());
    expect(await screen.findByText(/Is it one of these\?/)).toBeTruthy();
    expect(h.rpc).not.toHaveBeenCalled();
    expect((await row()).textContent).toContain('No, add a new teacher');
    fireEvent.click(await row());
    await waitFor(() => expect(args().p_confirm_same_name).toBe(true));
  });

  it('only the server knows the name: its people are shown and can be picked', async () => {
    h.rpc.mockResolvedValue({ data: { status: 'same_name', matches: [{ profile_id: 'm1', name: 'Jos\u00e9 Paz' }] }, error: null });
    await group('Jose Paz');
    fireEvent.click(await row());
    expect(await screen.findByText(/Is it one of these\?/)).toBeTruthy();
    fireEvent.click(screen.getByRole('option', { name: /Jos\u00e9 Paz/ }));
    expect(onAdd).toHaveBeenCalledWith({ id: 'm1', name: 'Jos\u00e9 Paz' });
    expect(h.rpc).toHaveBeenCalledTimes(1);
  });

  it('an organiser sees no add row; a name with no letter offers none either', async () => {
    h.admin = false;
    await group('Ana Lopez');
    await screen.findByText('No one found for that name.');
    expect(screen.queryByTestId('picker-add-row')).toBeNull();
    cleanup();
    h.admin = true;
    await group('1234');
    await screen.findByText('No one found for that name.');
    expect(screen.queryByTestId('picker-add-row')).toBeNull();
  });
});

describe('a person without a page', () => {
  const chip = (id: string, avatarUrl: string | null = null) => <PersonChip person={{ id, name: 'Ana Lopez', href: `/teachers/${id}`, avatarUrl, role: 'Teacher', profileType: 'teacher', level: null }} />;
  it('is a plain name; people with a page or a photo keep the link; one read for all', async () => {
    h.pages = ['has'];
    show(<>{chip('none')}{chip('has')}{chip('photo', 'https://x/a.jpg')}</>);
    await waitFor(() => expect(screen.getAllByRole('link')).toHaveLength(2));
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/teachers/has', '/teachers/photo']);
    expect(h.asked).toEqual([['none', 'has']]);
  });
});

describe('the flyer pasted in the admin app', () => {
  const pic = (type = 'image/png', size = 10) => new Blob([new Uint8Array(size)], { type });
  const opener = { postMessage: vi.fn() };
  const ws = (series: object = {}, dates: object[] = []) => ({ series: { id: 's1', version: 3, name: 'Friday', format: 'recurring', default_cover_image_url: 'https://x/old.jpg', ...series }, dates }) as unknown as EventWorkspace;
  const save = vi.fn();
  const arrive = (data: unknown, over: { origin?: string; source?: unknown } = {}) => act(() => {
    const e = new MessageEvent('message', { data, origin: over.origin ?? 'http://localhost:5173' });
    Object.defineProperty(e, 'source', { value: 'source' in over ? over.source : opener });
    window.dispatchEvent(e);
  });
  const mount = (w = ws(), url?: string) => { setOpener(opener); show(<PastedFlyer ws={w} saveNow={save} />, url); };
  beforeEach(() => { opener.postMessage.mockReset(); save.mockReset().mockResolvedValue({ ok: true, error: null }); });

  it('says it is ready with no data in it; nothing is saved before "Use this flyer"', () => {
    mount();
    expect(opener.postMessage).toHaveBeenCalledWith({ type: 'bc-flyer-ready' }, '*');
    expect(screen.queryByRole('dialog')).toBeNull();
    arrive({ type: 'bc-flyer', file: pic() });
    expect(screen.getByText('It takes the place of the flyer on this event.')).toBeTruthy();
    expect(h.upload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Keep the old one'));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByTestId('where').textContent).toBe('');
  });

  it('ignores another window, another origin and another message', () => {
    mount();
    arrive({ type: 'bc-flyer', file: pic() }, { source: window });
    arrive({ type: 'bc-flyer', file: pic() }, { origin: 'https://localhost.evil.com' });
    arrive({ type: 'bc-flyer', file: pic() }, { origin: 'null' });
    arrive({ type: 'other', file: pic() });
    expect(screen.queryByRole('dialog')).toBeNull();
    arrive({ type: 'bc-flyer', file: pic() }, { origin: 'http://127.0.0.1:9' });
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('no param: nothing is asked', () => {
    mount(ws(), '/e');
    expect(opener.postMessage).not.toHaveBeenCalled();
  });

  it('only small JPEG, PNG and WebP pictures count', () => {
    expect(flyerFileOf(pic('image/webp'))).toBeInstanceOf(File);
    for (const bad of [pic('image/svg+xml'), pic('image/png', 0), pic('image/jpeg', PASTED_MAX_BYTES + 1), 'x', null]) expect(flyerFileOf(bad)).toBeNull();
  });

  it('nothing in 10 seconds, no opener or a bad file: choose the picture here', () => {
    const LOST = 'We could not open that flyer. Choose the picture here.';
    vi.useFakeTimers();
    mount();
    act(() => { vi.advanceTimersByTime(PASTED_WAIT_MS - 1); });
    expect(screen.queryByText(LOST)).toBeNull();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.getByText(LOST)).toBeTruthy();
    cleanup();
    mount();
    arrive({ type: 'bc-flyer', file: pic('text/html') });
    expect(screen.getByText(LOST)).toBeTruthy();
    cleanup();
    setOpener(null);
    show(<PastedFlyer ws={ws({ default_cover_image_url: null })} saveNow={save} />);
    expect(screen.getByText(LOST)).toBeTruthy();
    fireEvent.change(screen.getByTestId('pasted-file'), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    expect(screen.getByText('This event has no flyer yet.')).toBeTruthy();
    expect(screen.getByText('Use this flyer')).toBeTruthy();
  });

  it('"Use this flyer": one upload and one save however often it is tapped, then the sheet is gone', async () => {
    mount();
    arrive({ type: 'bc-flyer', file: pic() });
    const b = screen.getByText('Use this flyer');
    fireEvent.click(b); fireEvent.click(b);
    expect(screen.getByText('Saving\u2026').closest('button')!.disabled).toBe(true);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(h.upload).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toMatchObject([{ target: 'series', id: 's1', version: 3, command: { payload: { name: 'Friday', default_cover_image_url: 'https://x/new.jpg' } } }]);
    expect(save.mock.calls[0][1]).toEqual([{ name: 'Friday', default_cover_image_url: 'https://x/old.jpg' }]);
  });

  it('a one-off saves its date and the event together', async () => {
    mount(ws({ format: 'one_off' }, [{ id: 'd1', version: 7, lifecycle_status: 'scheduled' }]));
    arrive({ type: 'bc-flyer', file: pic() });
    fireEvent.click(screen.getByText('Use this flyer'));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(h.detail).toHaveBeenCalledWith('d1', 'admin'); // an admin who does not own the event may still read the date
    expect(save.mock.calls[0][0]).toMatchObject([
      { target: 'occurrence', id: 'd1', version: 7, together: true, command: { payload: { cover_image_url: 'https://x/new.jpg' } } },
      { target: 'series', together: true },
    ]);
  });

  it('upload without signal, then a refused save: the flyer stays, and the retry does not upload twice', async () => {
    h.upload.mockRejectedValueOnce(new Error('no signal'));
    save.mockResolvedValueOnce({ ok: false, error: 'refused' });
    mount();
    arrive({ type: 'bc-flyer', file: pic() });
    const FAILED = 'Could not save it. Your flyer is still here.';
    fireEvent.click(screen.getByText('Use this flyer'));
    await screen.findByText(FAILED);
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Use this flyer'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await screen.findByText(FAILED);
    fireEvent.click(screen.getByText('Use this flyer'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(h.upload).toHaveBeenCalledTimes(2);
  });

  describe('for one night (?night=)', () => {
    const night = (id: string, date = '2099-12-19', over: object = {}) => ({ id, version: 4, occurrence_date: date, lifecycle_status: 'scheduled', override_keys: [], ...over });
    const LINE = 'It takes the place of the flyer on Sat 19 Dec only.';
    const go = (w: EventWorkspace, id = 'n1') => { mount(w, `/e?night=${id}&pasted=1`); arrive({ type: 'bc-flyer', file: pic() }); };

    it.each(['recurring', 'course'])('%s: one step, on that date only, with its own flyer to undo to', async (format) => {
      h.detail.mockResolvedValue({ coverImageOverride: 'https://x/own.jpg' });
      go(ws({ format }, [night('n0', '2099-12-12'), night('n1')]));
      expect(screen.getByText(LINE)).toBeTruthy();
      const b = screen.getByText('Use this flyer');
      fireEvent.click(b); fireEvent.click(b);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(h.upload).toHaveBeenCalledTimes(1);
      expect(save).toHaveBeenCalledTimes(1);
      expect(save.mock.calls[0][0]).toEqual([{ part: expect.any(String), target: 'occurrence', id: 'n1', version: 4, order: 1, command: { kind: 'occurrence.set_override', payload: { cover_image_url: 'https://x/new.jpg' } } }]);
      expect(save.mock.calls[0][1]).toEqual([{ cover_image_url: 'https://x/own.jpg' }]);
      expect(screen.getByTestId('where').textContent).toBe('?night=n1');
    });

    it.each([
      ['no flyer at all', null, [], 'Not now'],
      ['only the event has one', 'https://x/old.jpg', [], 'Keep the old one'],
      ['only the night has one', null, ['cover_image_url'], 'Keep the old one'],
    ])('%s: the line stays, the button follows the old flyer', (_n, url, keys, word) => {
      go(ws({ default_cover_image_url: url }, [night('n1', '2099-12-19', { override_keys: keys })]));
      expect(screen.getByText(LINE)).toBeTruthy();
      fireEvent.click(screen.getByText(word));
      expect(save).not.toHaveBeenCalled();
      expect(screen.getByTestId('where').textContent).toBe('?night=n1');
    });

    it.each([
      ['unknown', 'zz', {}, {}],
      ['empty', '', {}, {}],
      ['cancelled', 'n1', { lifecycle_status: 'cancelled' }, {}],
      ['past', 'n1', { occurrence_date: '2020-01-04' }, {}],
      ['not loaded yet', 'zz', {}, { hasMore: true, nextBefore: '2099-12-19' }],
    ])('%s night: no sheet, nothing sent', (_n, id, over, more) => {
      h.rpc.mockReturnValue(new Promise(() => undefined)); // the older dates never answer
      go({ ...ws({}, [night('n1', '2099-12-19', over)]), ...more } as EventWorkspace, id);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(h.upload).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
    });

    it('cancelled while the picture uploads: nothing is saved, not on the event either, and the sheet says so', async () => {
      let done: (u: string) => void = () => undefined;
      h.upload.mockReturnValue(new Promise<string>((r) => { done = r; }));
      setOpener(opener);
      const qc = new QueryClient();
      const at = (w: EventWorkspace) => <QueryClientProvider client={qc}><MemoryRouter initialEntries={['/e?night=n1&pasted=1']}><PastedFlyer ws={w} saveNow={save} /></MemoryRouter></QueryClientProvider>;
      const r = render(at(ws({}, [night('n1')])));
      arrive({ type: 'bc-flyer', file: pic() });
      fireEvent.click(screen.getByText('Use this flyer'));
      r.rerender(at(ws({}, [night('n1', '2099-12-19', { lifecycle_status: 'cancelled' })])));
      await act(async () => { done('https://x/new.jpg'); });
      expect(await screen.findByText('Could not save it. Your flyer is still here.')).toBeTruthy();
      expect(screen.getByText(LINE)).toBeTruthy();
      await act(async () => { fireEvent.click(screen.getByText('Use this flyer')); });
      expect(save).not.toHaveBeenCalled();
    });

    it('a refused save keeps the picture; the retry does not upload again and is still for that night', async () => {
      save.mockResolvedValueOnce({ ok: false, error: 'refused' });
      go(ws({}, [night('n1')]));
      fireEvent.click(screen.getByText('Use this flyer'));
      await screen.findByText('Could not save it. Your flyer is still here.');
      expect(screen.getByAltText('The pasted flyer')).toBeTruthy();
      fireEvent.click(screen.getByText('Use this flyer'));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(h.upload).toHaveBeenCalledTimes(1);
      expect(save.mock.calls[1][0]).toMatchObject([{ target: 'occurrence', id: 'n1' }]);
      expect(save.mock.calls[1][0]).toHaveLength(1);
    });

    it.each([['one_off', ['occurrence', 'series']], ['festival', ['series']]])('%s: a night in the address changes nothing', async (format, targets) => {
      go(ws({ format }, [night('n1')]));
      expect(screen.getByText('It takes the place of the flyer on this event.')).toBeTruthy();
      fireEvent.click(screen.getByText('Use this flyer'));
      await waitFor(() => expect(save).toHaveBeenCalled());
      expect((save.mock.calls[0][0] as { target: string }[]).map((s) => s.target)).toEqual(targets);
    });
  });

  it('a new event: the picture waits for the form and becomes its flyer once', () => {
    setOpener(opener);
    const put = vi.fn();
    const Form = () => { useTakePasted(put); return null; };
    const r = show(<PastedForCreate />);
    arrive({ type: 'bc-flyer', file: pic() });
    expect(screen.queryByRole('dialog')).toBeNull();
    render(<Form />); render(<Form />);
    expect(put).toHaveBeenCalledTimes(1);
    expect(put.mock.calls[0][0]).toBeInstanceOf(File);
    r.unmount();
  });
});
