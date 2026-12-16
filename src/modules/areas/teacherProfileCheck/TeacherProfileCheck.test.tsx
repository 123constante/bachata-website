// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { NO_PROFILE_CONTACT_LABEL, NO_PROFILE_CONTACT_URL, NO_PROFILE_TEXT, type ProfileCompletion } from '@/lib/profileCompletion';

const h = vi.hoisted(() => ({
  completion: { status: 'incomplete', missing: ['first_name', 'based_city_id', 'dance_role', 'avatar_url'], profileId: 'p1' } as ProfileCompletion,
  refetch: vi.fn(),
  save: vi.fn(),
  reset: vi.fn(),
  flag: true,
  roleFlag: false,
  ensure: vi.fn(),
}));
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => ({ ...h.completion, refetch: h.refetch }) }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: (...a: unknown[]) => h.save(...a) }));
vi.mock('./flag', () => ({ isTeacherProfileCheckOn: () => h.flag, isTeacherRoleSignupOn: () => h.roleFlag }));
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
  h.flag = true;
  h.roleFlag = false;
  h.ensure.mockReset().mockResolvedValue('created');
  h.completion = { status: 'incomplete', missing: [...ALL], profileId: 'p1' };
  h.refetch.mockReset().mockResolvedValue({ status: 'complete', missing: [], profileId: 'p1' });
  h.save.mockReset().mockResolvedValue({});
  h.reset.mockReset();
});
afterEach(cleanup);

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

  it('switch off: the area renders exactly as before, no check', () => {
    h.flag = false;
    mount();
    expect(screen.getByTestId('area')).toBeTruthy();
    expect(screen.queryByTestId('teacher-check')).toBeNull();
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

  it('photo error keeps the typed values and offers Message us', () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('photo-fail'));
    expect(screen.getByText('The photo did not upload. Your other answers are kept. Try again.')).toBeTruthy();
    expect(screen.getByText('Cannot add a photo? Message us')).toBeTruthy();
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(screen.getByRole('radio', { name: 'Leader' }).getAttribute('aria-checked')).toBe('true');
  });

  it('photo refused by the face check: ONE red note (the refusal), Message us kept, answers kept, save disabled', () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('photo-refuse'));
    expect(screen.getByTestId('face-refusal')).toBeTruthy();
    expect(screen.queryByText('The photo did not upload. Your other answers are kept. Try again.')).toBeNull();
    expect(screen.getByText('Cannot add a photo? Message us')).toBeTruthy();
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(btn().disabled).toBe(true);
  });

  it('photo upload network error (no refusal shown): the upload-failed line is the one note, save disabled', () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('photo-fail'));
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    expect(screen.getAllByText('The photo did not upload. Your other answers are kept. Try again.').length).toBe(1);
    expect(btn().disabled).toBe(true);
  });

  it('refused, then a network error on the next try: the refusal goes and the upload-failed line comes back', async () => {
    mount();
    fillAll('photo');
    fireEvent.click(screen.getByTestId('photo-refuse'));
    fireEvent.click(screen.getByTestId('photo-retry-fail'));
    await act(() => new Promise((r) => setTimeout(r, 5)));
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    expect(screen.getByText('The photo did not upload. Your other answers are kept. Try again.')).toBeTruthy();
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

  it('no_profile: no form (a save cannot succeed), the no-profile message and WhatsApp link, area closed', () => {
    h.completion = { status: 'no_profile', missing: [...ALL], profileId: null };
    mount();
    expect(screen.queryByTestId('teacher-check')).toBeNull();
    expect(screen.queryByRole('button', { name: /Save and open/ })).toBeNull();
    expect(screen.queryByTestId('area')).toBeNull();
    expect(screen.getByTestId('teacher-check-no-profile').querySelector('p')!.textContent).toBe(NO_PROFILE_TEXT);
    const link = screen.getByRole('link', { name: NO_PROFILE_CONTACT_LABEL }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(NO_PROFILE_CONTACT_URL);
  });

  it.each(['error', 'signed_out'] as const)('%s: fails open, the area shows, no check', (status) => {
    h.completion = { status, missing: [], profileId: null };
    mount();
    expect(screen.getByTestId('area')).toBeTruthy();
    expect(screen.queryByTestId('teacher-check')).toBeNull();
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
    it('switch on + complete: called once, even after a re-render; nothing shown for it', () => {
      h.roleFlag = true; done();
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
    it('switch off + complete: never called', () => {
      done(); mount();
      expect(h.ensure).not.toHaveBeenCalled();
    });
    it('switch on + incomplete: not called by the mount path', () => {
      h.roleFlag = true; mount();
      expect(h.ensure).not.toHaveBeenCalled();
    });
  });

  describe('teacher role at sign-up (switch on)', () => {
    const saveAll = async () => { mount(); fillAll(); await act(async () => { fireEvent.click(btn()); }); };

    it('switch off: the RPC is never called', async () => {
      await saveAll();
      expect(h.ensure).not.toHaveBeenCalled();
      expect(screen.getByTestId('teacher-check-saved')).toBeTruthy();
    });

    it('on + complete + created: called once, green banner', async () => {
      h.roleFlag = true;
      await saveAll();
      expect(h.ensure).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('teacher-check-saved').textContent).toBe('You are on the Teachers page. Lisbon, with your photo.');
      expect(screen.queryByTestId('teacher-check-listing-notice')).toBeNull();
    });

    it('not_teacher: no green banner, no notice, area shows', async () => {
      h.roleFlag = true;
      h.ensure.mockResolvedValue('not_teacher');
      await saveAll();
      expect(screen.queryByTestId('teacher-check-saved')).toBeNull();
      expect(screen.queryByTestId('teacher-check-listing-notice')).toBeNull();
      expect(screen.getByTestId('area')).toBeTruthy();
    });

    it('possible_duplicate: notice with Message us, no green banner', async () => {
      h.roleFlag = true;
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
      h.roleFlag = true;
      h.ensure.mockResolvedValue(st);
      await saveAll();
      expect(screen.getByTestId('teacher-check-listing-notice').textContent).toMatch(/could not put you on the Teachers page yet/);
      expect(screen.getByTestId('area')).toBeTruthy();
    });

    it('order: the RPC is called before the re-check', async () => {
      h.roleFlag = true;
      const order: string[] = [];
      h.ensure.mockImplementation(async () => { order.push('rpc'); return 'created'; });
      h.refetch.mockImplementation(async () => { order.push('refetch'); return { status: 'complete', missing: [], profileId: 'p1' }; });
      await saveAll();
      expect(order).toEqual(['rpc', 'refetch']);
    });

    it('re-check incomplete after created: no banner, area closed, form keeps typed answers', async () => {
      h.roleFlag = true;
      h.ensure.mockResolvedValue('created');
      h.refetch.mockResolvedValueOnce({ status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' });
      await saveAll();
      expect(h.ensure).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('teacher-check-saved')).toBeNull();
      expect(screen.queryByTestId('area')).toBeNull();
      expect(btn()).toBeTruthy();
    });

    it('double tap calls it once', async () => {
      h.roleFlag = true;
      mount();
      fillAll();
      await act(async () => { fireEvent.click(btn()); fireEvent.click(btn()); });
      expect(h.ensure).toHaveBeenCalledTimes(1);
    });
  });
});
