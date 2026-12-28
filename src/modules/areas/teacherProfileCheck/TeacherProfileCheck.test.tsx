// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ProfileCompletion } from '@/lib/profileCompletion';

const h = vi.hoisted(() => ({
  completion: { status: 'incomplete', missing: ['first_name', 'based_city_id', 'dance_role', 'avatar_url'], profileId: 'p1' } as ProfileCompletion,
  refetch: vi.fn(),
  save: vi.fn(),
  reset: vi.fn(),
  ensure: vi.fn(),
  /** true = the real useProfileCompletion, on made-up server answers. */
  real: false,
  rpc: vi.fn(),
}));
vi.mock('@/hooks/useProfileCompletion', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useProfileCompletion')>('@/hooks/useProfileCompletion');
  return { useProfileCompletion: () => (h.real ? actual.useProfileCompletion() : { ...h.completion, refetch: h.refetch }) };
});
vi.mock('@/hooks/useAuth', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useAuth')>('@/hooks/useAuth');
  return { ...actual, useAuth: () => (h.real ? { user: { id: 'u1' } } : actual.useAuth()) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: (...a: unknown[]) => h.save(...a) }));
vi.mock('./ensureMyTeachingRole', () => ({ ensureMyTeachingRole: (...a: unknown[]) => h.ensure(...a) }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('../index', () => ({
  TeacherAreaPage: () => <p data-testid="area">teacher area</p>,
  TeacherProfilePage: () => <p>details</p>,
  DjAreaPage: () => <p>dj</p>,
  DjProfilePage: () => <p>dj details</p>,
}));
vi.mock('../home/YourAreasPage', () => ({ default: () => <p>areas</p> }));
vi.mock('@/components/ui/city-picker', () => ({
  CityPicker: ({ onChange, notFoundSlot, anyCity }: { onChange: (id: string, c?: { id: string; name: string; display_name: string }) => void; notFoundSlot?: React.ReactNode; anyCity?: boolean }) => (
    <div>
      <button type="button" data-testid="pick-city" data-any={String(anyCity)} onClick={() => onChange('c1', { id: 'c1', name: 'Lisbon', display_name: 'Lisbon' })}>Choose your city</button>
      {notFoundSlot}
    </div>
  ),
}));
vi.mock('@/components/profile/AvatarUpload', async () => {
  const { useState } = await vi.importActual<typeof import('react')>('react');
  // Stands in for the real block: its face check shows its own red refusal (data-testid face-refusal), as AvatarUpload does.
  const AvatarUpload = ({ onChange, onBusyChange, onZoomWaitChange }: { onChange: (u: string) => void; onBusyChange?: (b: boolean) => void; onZoomWaitChange?: (w: boolean) => void }) => {
    const [refused, setRefused] = useState(false);
    return (
    <>
      <button type="button" data-testid="photo-refuse" onClick={() => { onBusyChange?.(true); setRefused(true); onBusyChange?.(false); }}>refuse</button>
      {/* As the real block: a new pick clears the refusal and reports busy, then the check/upload awaits before idle. */}
      <button type="button" data-testid="photo-retry-fail" onClick={() => { onBusyChange?.(true); setRefused(false); setTimeout(() => onBusyChange?.(false), 0); }}>retry fail</button>
      {refused && <div role="alert" data-testid="face-refusal">We can&rsquo;t see your face. Choose a clear photo of just you.</div>}
      <button type="button" data-testid="photo-ok" onClick={() => { onBusyChange?.(true); setRefused(false); onChange('https://x/p.jpg'); onBusyChange?.(false); }}>ok</button>
      <button type="button" data-testid="photo-fail" onClick={() => { onBusyChange?.(true); setRefused(false); onBusyChange?.(false); }}>fail</button>
      <button type="button" data-testid="zoom-wait" onClick={() => { onBusyChange?.(true); onZoomWaitChange?.(true); }}>zoom wait</button>
      <button type="button" data-testid="zoom-upload" onClick={() => onZoomWaitChange?.(false)}>zoom upload</button>
      <button type="button" data-testid="photo-busy" onClick={() => onBusyChange?.(true)}>busy</button>
    </>
    );
  };
  return { AvatarUpload };
});

import AreaRoutes from '../home/AreaRoutes';
import { TeacherAreaWithCheck } from './TeacherProfileCheck';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';

const ALL = ['first_name', 'based_city_id', 'dance_role', 'avatar_url'] as const;
const qcWithSpy = () => {
  const c = new QueryClient();
  vi.spyOn(c, 'resetQueries').mockImplementation((...a: unknown[]) => { h.reset(...a); return Promise.resolve(); });
  return c;
};
const mount = () =>
  render(
    <QueryClientProvider client={qcWithSpy()}>
      <MemoryRouter initialEntries={['/']}><AreaRoutes area="teacher" /></MemoryRouter>
    </QueryClientProvider>,
  );
const btn = () => screen.getByRole('button', { name: /Save and open my teacher area|Uploading/ }) as HTMLButtonElement;
const fillAll = (skip?: string) => {
  if (skip !== 'first_name') fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ana' } });
  if (skip !== 'city') fireEvent.click(screen.getByTestId('pick-city'));
  if (skip !== 'role') fireEvent.click(screen.getByRole('radio', { name: 'Leader' }));
  if (skip !== 'photo') fireEvent.click(screen.getByTestId('photo-ok'));
};

beforeEach(() => {
  h.ensure.mockReset().mockResolvedValue('created');
  h.real = false;
  h.rpc.mockReset();
  h.completion = { status: 'incomplete', missing: [...ALL], profileId: 'p1' };
  h.refetch.mockReset().mockResolvedValue({ status: 'complete', missing: [], profileId: 'p1' });
  h.save.mockReset().mockResolvedValue({});
  h.reset.mockReset();
});
afterEach(cleanup);

describe('the first "who am I" read is slow, fails or has no signal (F8)', () => {
  /** Reads the same answer inside the area, as the Switch pill does: a failed read is asked again when it mounts. */
  const Pill = () => <i>{useProfileCompletion().status}</i>;
  const at = (path: string) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}><TeacherAreaWithCheck><p data-testid="area">area</p><Pill /></TeacherAreaWithCheck></MemoryRouter>
    </QueryClientProvider>
  );
  const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const answer = (fn: string) => Promise.resolve({ data: fn === 'profile_complete_v1' ? true : 'p1', error: null });
  const asked = () => h.rpc.mock.calls.filter((c) => c[0] === '_my_dancer_profile_id_v1').length;
  beforeEach(() => { h.real = true; vi.useFakeTimers(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); act(() => onlineManager.setOnline(true)); });

  it('failed: the area opens and STAYS open, not a blank page and a new read for ever', async () => {
    h.rpc.mockImplementation(() => new Promise((r) => { setTimeout(() => r({ data: null, error: { message: 'boom' } }), 50); }));
    render(at('/account/t'));
    await tick(60);
    expect(screen.getByTestId('area')).toBeTruthy();
    // The pill asks once more: the area stays on the screen while it does.
    await tick(20);
    expect(screen.getByTestId('area')).toBeTruthy();
    await tick(2000);
    expect(screen.getByTestId('area')).toBeTruthy();
    expect(asked()).toBeLessThanOrEqual(2);
  });

  it.each(['/account/t', '/account/t/details'])('%s slow: pale loading, then Try again really asks again and the area opens', async (path) => {
    h.rpc.mockImplementation(() => new Promise(() => {}));
    render(at(path));
    await tick(0);
    const wait = screen.getByTestId('role-area-wait');
    expect([wait.className, wait.dataset.look, wait.dataset.role]).toEqual(['th', 'pale', 'teacher']);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    await tick(9000);
    expect(wait.textContent).toContain('did not load');
    const before = asked();
    h.rpc.mockImplementation(answer);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await tick(10);
    expect(asked()).toBe(before + 1);
    expect(screen.getByTestId('area')).toBeTruthy();
  });

  it('no signal: says so at once, and opens by itself when the signal is back', async () => {
    onlineManager.setOnline(false);
    h.rpc.mockImplementation(answer);
    render(at('/account/t'));
    await tick(0);
    expect(screen.getByTestId('role-area-wait').textContent).toContain('did not load');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    await act(async () => { onlineManager.setOnline(true); });
    await tick(10);
    expect(screen.getByTestId('area')).toBeTruthy();
  });

  it('the private lessons page keeps its own waiting screen', async () => {
    h.rpc.mockImplementation(() => new Promise(() => {}));
    render(at('/account/t/lessons'));
    await tick(9000);
    expect(screen.getByTestId('teacher-check-loading')).toBeTruthy();
    expect(screen.queryByTestId('role-area-wait')).toBeNull();
  });
});

describe('TeacherProfileCheck', () => {
  it('zoom waiting for a tap: the button reads Save and open my teacher area, disabled; uploading reads Uploading...', () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('zoom-wait'));
    expect(btn().textContent).toBe('Save and open my teacher area');
    expect(btn().disabled).toBe(true);
    fireEvent.click(screen.getByTestId('zoom-upload'));
    expect(btn().textContent).toBe('Uploading...');
    expect(btn().disabled).toBe(true);
  });

  it('incomplete: the check shows, the area is not usable, and the new-teacher note is exact', () => {
    mount();
    expect(screen.getByTestId('teacher-check')).toBeTruthy();
    expect(screen.queryByTestId('area')).toBeNull();
    expect(screen.getByText('Finish your profile first, then you can use your teacher area. Students find you on the Teachers page once it is done.')).toBeTruthy();
    expect(screen.getByTestId('pick-city').getAttribute('data-any')).toBe('true');
    expect(screen.getByText('Cannot find your city? Message us')).toBeTruthy();
  });

  it('complete: the area shows, no check', () => {
    h.completion = { status: 'complete', missing: [], profileId: 'p1' };
    mount();
    expect(screen.getByTestId('area')).toBeTruthy();
    expect(screen.queryByTestId('teacher-check')).toBeNull();
  });

  it.each(['first_name', 'city', 'role', 'photo'])('with only %s missing the button stays grey', (skip) => {
    mount();
    expect(btn().disabled).toBe(true);
    fillAll(skip);
    expect(btn().disabled).toBe(true);
  });

  it('all four set: the button works, saves all four, resets the gate, opens the area with the green note', async () => {
    mount();
    fillAll();
    expect(btn().disabled).toBe(false);
    await act(async () => { fireEvent.click(btn()); });
    expect(h.save).toHaveBeenCalledWith({ first_name: 'Ana', based_city_id: 'c1', dance_role: 'Leader', avatar_url: 'https://x/p.jpg' });
    expect(h.refetch).toHaveBeenCalled();
    expect(h.reset).toHaveBeenCalled();
    expect(screen.getByTestId('area')).toBeTruthy();
    expect(screen.queryByTestId('teacher-check')).toBeNull();
    expect(screen.getByTestId('teacher-check-saved').textContent).toBe('You are on the Teachers page. Lisbon, with your photo.');
  });

  it('existing teacher missing only the photo: exact note, ticks, and only the photo is sent', async () => {
    h.completion = { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' };
    mount();
    expect(screen.getByText('One thing is missing. Add your photo to keep using your teacher area.')).toBeTruthy();
    expect(screen.getAllByText(/done$/).length).toBe(3);
    fireEvent.click(screen.getByTestId('photo-ok'));
    await act(async () => { fireEvent.click(btn()); });
    expect(h.save).toHaveBeenCalledWith({ avatar_url: 'https://x/p.jpg' });
  });

  it('photo busy: button says Uploading... and is grey', () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('photo-busy'));
    expect(btn().textContent).toBe('Uploading...');
    expect(btn().disabled).toBe(true);
  });

  it('photo block ends with no photo (Cancel after a failed upload): no photo error of our own, answers kept, Message us offered', () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('photo-fail'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/did not upload/)).toBeNull();
    expect(screen.getByText('Cannot add a photo? Message us')).toBeTruthy();
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(screen.getByRole('radio', { name: 'Leader' }).getAttribute('aria-checked')).toBe('true');
    expect(btn().disabled).toBe(true);
  });

  it('photo refused by the face check: ONE red note (the refusal), Message us kept, answers kept, save disabled', () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('photo-refuse'));
    expect(screen.getByTestId('face-refusal')).toBeTruthy();
    expect(screen.getAllByRole('alert').length).toBe(1);
    expect(screen.queryByText(/did not upload/)).toBeNull();
    expect(screen.getByText('Cannot add a photo? Message us')).toBeTruthy();
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(btn().disabled).toBe(true);
  });

  it('refused, then another pick that ends with no photo: no page photo error, Message us and answers kept', async () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('photo-refuse'));
    fireEvent.click(screen.getByTestId('photo-retry-fail'));
    expect(screen.queryByText('Cannot add a photo? Message us')).toBeNull(); // hidden while the block is busy
    await act(() => new Promise((r) => setTimeout(r, 5)));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/did not upload/)).toBeNull();
    expect(screen.getByText('Cannot add a photo? Message us')).toBeTruthy();
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(btn().disabled).toBe(true);
  });

  it('city name not known (city already on the profile): the banner reads as one sentence', async () => {
    h.completion = { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' };
    mount();
    fireEvent.click(screen.getByTestId('photo-ok'));
    await act(async () => { fireEvent.click(btn()); });
    expect(screen.getByTestId('teacher-check-saved').textContent).toBe('You are on the Teachers page, with your photo.');
  });

  it('save error: inline error, values kept, button usable again, no gate reset', async () => {
    h.save.mockRejectedValueOnce(new Error('boom'));
    mount();
    fillAll();
    await act(async () => { fireEvent.click(btn()); });
    expect(screen.getByTestId('teacher-check-save-error')).toBeTruthy();
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(btn().disabled).toBe(false);
    expect(h.reset).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(btn()); });
    expect(screen.getByTestId('area')).toBeTruthy();
  });

  it('no_profile: no form (a save cannot succeed), the set-up card, area closed', () => {
    h.completion = { status: 'no_profile', missing: [...ALL], profileId: null };
    mount();
    expect(screen.queryByTestId('teacher-check')).toBeNull();
    expect(screen.queryByRole('button', { name: /Save and open/ })).toBeNull();
    expect(screen.queryByTestId('area')).toBeNull();
    expect(screen.getByTestId('setup-prompt-go').getAttribute('href')).toMatch(/^\/finish-profile\?returnTo=/);
    expect(screen.queryByRole('link', { name: /whatsapp/i })).toBeNull();
  });

  it.each(['error', 'signed_out'] as const)('%s: fails open, the area shows, no check', (status) => {
    h.completion = { status, missing: [], profileId: null };
    mount();
    expect(screen.getByTestId('area')).toBeTruthy();
    expect(screen.queryByTestId('teacher-check')).toBeNull();
    expect(screen.queryByTestId('setup-prompt-card')).toBeNull();
  });

  it('re-check still incomplete after save: form and typed answers kept, re-check line shown, area closed', async () => {
    h.refetch.mockResolvedValueOnce({ status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' });
    mount();
    fillAll();
    await act(async () => { fireEvent.click(btn()); });
    expect(screen.queryByTestId('area')).toBeNull();
    expect(screen.getByTestId('teacher-check-recheck').textContent).toBe('Saved. Still to add: photo.');
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(screen.getByRole('radio', { name: 'Leader' }).getAttribute('aria-checked')).toBe('true');
    expect(btn().disabled).toBe(false);
  });

  it('re-check errors after save: form kept, the could-not-re-check line shown, area closed', async () => {
    h.refetch.mockResolvedValueOnce({ status: 'error', missing: [], profileId: null });
    mount();
    fillAll();
    await act(async () => { fireEvent.click(btn()); });
    expect(screen.queryByTestId('area')).toBeNull();
    expect(screen.getByTestId('teacher-check-recheck').textContent).toMatch(/^Saved\. We couldn’t re-check your profile/);
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
  });

  it('double tap saves once', async () => {
    let done: (v: unknown) => void = () => undefined;
    h.save.mockReturnValueOnce(new Promise((r) => { done = r; }));
    mount();
    fillAll();
    await act(async () => { fireEvent.click(btn()); fireEvent.click(btn()); });
    expect(h.save).toHaveBeenCalledTimes(1);
    expect(btn().disabled).toBe(true);
    await act(async () => { done({}); });
    expect(screen.getByTestId('area')).toBeTruthy();
  });

  it.each([
    ['avatar_url', 'Add your photo'], ['based_city_id', 'Add your city'], ['first_name', 'Add your first name'], ['dance_role', 'Choose your role'],
  ] as const)('existing teacher missing only %s: the note names it', (field, ask) => {
    h.completion = { status: 'incomplete', missing: [field], profileId: 'p1' };
    mount();
    expect(screen.getByText(`One thing is missing. ${ask} to keep using your teacher area.`)).toBeTruthy();
  });

  describe('teacher role asked on a complete profile (F1)', () => {
    const done = () => { h.completion = { status: 'complete', missing: [], profileId: 'p1' }; };
    it('complete: called once, even after a re-render; nothing shown for it', () => {
      done();
      const { rerender } = mount();
      rerender(
        <QueryClientProvider client={qcWithSpy()}>
          <MemoryRouter initialEntries={['/']}><AreaRoutes area="teacher" /></MemoryRouter>
        </QueryClientProvider>,
      );
      expect(h.ensure).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('teacher-check-saved')).toBeNull();
      expect(screen.getByTestId('area')).toBeTruthy();
    });
    it('incomplete: not called by the mount path', () => {
      mount();
      expect(h.ensure).not.toHaveBeenCalled();
    });
  });

  describe('teacher role at sign-up', () => {
    const saveAll = async () => { mount(); fillAll(); await act(async () => { fireEvent.click(btn()); }); };

    it('complete + created: called once, green banner', async () => {
      await saveAll();
      expect(h.ensure).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('teacher-check-saved').textContent).toBe('You are on the Teachers page. Lisbon, with your photo.');
      expect(screen.queryByTestId('teacher-check-listing-notice')).toBeNull();
    });

    it('not_teacher: no green banner, no notice, area shows', async () => {
      h.ensure.mockResolvedValue('not_teacher');
      await saveAll();
      expect(screen.queryByTestId('teacher-check-saved')).toBeNull();
      expect(screen.queryByTestId('teacher-check-listing-notice')).toBeNull();
      expect(screen.getByTestId('area')).toBeTruthy();
    });

    it('possible_duplicate: notice with Message us, no green banner', async () => {
      h.ensure.mockResolvedValue('possible_duplicate');
      await saveAll();
      const n = screen.getByTestId('teacher-check-listing-notice');
      expect(n.getAttribute('role')).toBe('status');
      expect(n.textContent).toMatch(/^Your profile is saved\. We think you may already be listed as a teacher/);
      const link = screen.getByRole('link', { name: 'Message us' }) as HTMLAnchorElement;
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noreferrer');
      expect(screen.queryByTestId('teacher-check-saved')).toBeNull();
    });

    it.each(['incomplete', 'error'])('%s: could-not-list notice, area still opens', async (st) => {
      h.ensure.mockResolvedValue(st);
      await saveAll();
      expect(screen.getByTestId('teacher-check-listing-notice').textContent).toMatch(/could not put you on the Teachers page yet/);
      expect(screen.getByTestId('area')).toBeTruthy();
    });

    it('order: the RPC is called before the re-check', async () => {
      const order: string[] = [];
      h.ensure.mockImplementation(async () => { order.push('rpc'); return 'created'; });
      h.refetch.mockImplementation(async () => { order.push('refetch'); return { status: 'complete', missing: [], profileId: 'p1' }; });
      await saveAll();
      expect(order).toEqual(['rpc', 'refetch']);
    });

    it('re-check incomplete after created: no banner, area closed, form keeps typed answers', async () => {
      h.ensure.mockResolvedValue('created');
      h.refetch.mockResolvedValueOnce({ status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' });
      await saveAll();
      expect(h.ensure).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('teacher-check-saved')).toBeNull();
      expect(screen.queryByTestId('area')).toBeNull();
      expect(btn()).toBeTruthy();
    });

    it('double tap calls it once', async () => {
      mount();
      fillAll();
      await act(async () => { fireEvent.click(btn()); fireEvent.click(btn()); });
      expect(h.ensure).toHaveBeenCalledTimes(1);
    });
  });
});
