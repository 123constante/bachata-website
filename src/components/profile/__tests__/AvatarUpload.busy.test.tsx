// @vitest-environment jsdom
/**
 * Brief face-photo-s3: Save waits while a photo is being checked (flags.facePhoto).
 * AvatarUpload: unmount mid-upload keeps the caller busy until after onChange;
 * unmount mid-check releases it at once. Callers: every control that saves or
 * leaves the step is disabled while busy (and Enter does not submit); flag off as main.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ComponentProps, ReactNode } from 'react';

const h = vi.hoisted(() => ({
  flags: { facePhoto: true },
  stub: false,
  check: vi.fn(),
  upload: vi.fn(),
  save: vi.fn(),
  saveAbout: vi.fn(),
  log: [] as string[],
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto' ? h.flags.facePhoto : Reflect.get(t, k)) }) };
});
vi.mock('@/lib/facePhoto', async (orig) => ({ ...(await orig<typeof import('@/lib/facePhoto')>()), checkFacePhoto: h.check }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: h.upload }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
// Callers render a stub that only reports busy; the AvatarUpload tests render the real block.
vi.mock('@/components/profile/AvatarUpload', async (orig) => {
  const real = await orig<typeof import('@/components/profile/AvatarUpload')>();
  const Stub = ({ onChange, onBusyChange }: { onChange: (u: string) => void; onBusyChange?: (b: boolean) => void }) => (
    <>
      <button type="button" onClick={() => onChange('https://cdn.example/old.jpg')} data-testid="stub-photo">Has a photo</button>
      <button type="button" onClick={() => onBusyChange?.(true)} data-testid="stub-busy">Pick another photo</button>
    </>
  );
  return { AvatarUpload: (p: ComponentProps<typeof real.AvatarUpload>) => (h.stub ? <Stub {...p} /> : <real.AvatarUpload {...p} />) };
});
// startOrganiserGate: the organiser sign-up only opens on a finished dancer profile, so its tests set 'complete'.
const pc = vi.hoisted(() => ({ status: 'incomplete' }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: pc.status, missing: ['first_name', 'avatar_url'], profileId: 'p1', refetch: async () => ({ status: 'complete', missing: [], profileId: 'p1' }) }),
  profileCompletionQueryKey: (id: string) => ['profile-completion', id],
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, authStatus: 'ready' }) }));
vi.mock('@/modules/organiser/self-signup/selfSignupApi', () => ({
  fetchFlagOn: async () => true,
  fetchNameMatches: async () => [],
  onboardOrganiser: async () => ({ kind: 'success', outcome: 'created', organiserId: 'o1', slug: 's', displayName: 'Ana Club' }),
}));
vi.mock('@/modules/organiser/home/onboarding/citySearch', () => ({ searchCities: async () => [{ id: 'c1', label: 'London, UK' }] }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: h.save }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/modules/organiser/claim-link/claimLinkApi', () => ({ saveAboutYou: h.saveAbout }));
vi.mock('@/modules/organiser/wizard/dancerApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/organiser/wizard/dancerApi')>()),
  fetchWizardDancer: async () => ({ other_roles: [], bio: 'I teach', whatsapp: null, show_whatsapp_publicly: false, avatar_url: null, based_city_id: null }),
  saveWizardDancer: async (d: Record<string, unknown>) => d,
  afterDancerSave: () => undefined,
}));
vi.mock('@/modules/organiser/home/onboarding/dancer4/dancer4Api', () => ({
  fetchChipCities: async () => [], fetchCityExists: async () => true, submitCityRequest: async () => undefined,
}));

import { AvatarUpload } from '../AvatarUpload';
import { FinishProfileScreen } from '@/pages/FinishProfile';
import AboutYouScreen from '@/modules/organiser/claim-link/AboutYouScreen';
import { Dancer4Flow } from '@/modules/organiser/home/onboarding/dancer4/Dancer4Flow';
import SelfSignupPage from '@/modules/organiser/self-signup/SelfSignupPage';
import { AboutStep } from '@/modules/admin-organisers/join/AboutStep';
import type { JoinPreview } from '@/modules/admin-organisers/join/joinModel';
import { FinishYourPage } from '@/modules/areas/teacher/finish/FinishYourPage';

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const pick = () => fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [new File(['x'], 'me.jpg', { type: 'image/jpeg' })] } });
const wrap = (ui: ReactNode, at = '/finish-profile') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>
  </QueryClientProvider>,
);
const deferred = <T,>() => { let resolve!: (v: T) => void; const promise = new Promise<T>((r) => { resolve = r; }); return { promise, resolve }; };

beforeEach(() => {
  h.flags.facePhoto = true;
  h.stub = false;
  h.log = [];
  h.check.mockReset().mockResolvedValue('ok');
  h.upload.mockReset();
  h.save.mockReset().mockResolvedValue({});
  h.saveAbout.mockReset().mockResolvedValue({ kind: 'saved' });
});
afterEach(cleanup);

describe('AvatarUpload busy on unmount (flag on)', () => {
  const mount = () => {
    const onChange = vi.fn((u: string) => h.log.push(`change:${u}`));
    const onBusyChange = vi.fn((b: boolean) => h.log.push(`busy:${b}`));
    const r = render(<AvatarUpload value={null} userId="u1" onChange={onChange} onBusyChange={onBusyChange} />);
    return { ...r, onChange };
  };

  it('unmounted mid-upload: busy stays true until after onChange', async () => {
    const up = deferred<string>();
    h.upload.mockReturnValue(up.promise);
    const { unmount } = mount();
    pick();
    await flush();
    expect(h.upload).toHaveBeenCalled();
    unmount();
    expect(h.log).toEqual(['busy:true']);
    await act(async () => { up.resolve('https://cdn.example/new.jpg'); });
    await flush();
    expect(h.log).toEqual(['busy:true', 'change:https://cdn.example/new.jpg', 'busy:false']);
  });

  it('unmounted mid-upload that fails: busy is still released', async () => {
    const up = deferred<string>();
    h.upload.mockReturnValue(up.promise.then(() => { throw new Error('net'); }));
    const { unmount } = mount();
    pick();
    await flush();
    unmount();
    await act(async () => { up.resolve(''); });
    await flush();
    expect(h.log).toEqual(['busy:true', 'busy:false']);
  });

  it('unmounted mid-check: busy is released at once and nothing follows', async () => {
    const chk = deferred<string>();
    h.check.mockReturnValue(chk.promise);
    const { unmount } = mount();
    pick();
    await flush();
    unmount();
    expect(h.log).toEqual(['busy:true', 'busy:false']);
    await act(async () => { chk.resolve('ok'); });
    await flush();
    expect(h.upload).not.toHaveBeenCalled();
    expect(h.log).toEqual(['busy:true', 'busy:false']);
  });
});

type Caller = { name: string; mount: () => void; save: () => HTMLElement; others: () => HTMLElement[]; form?: boolean };
const CALLERS: Caller[] = [
  {
    name: 'FinishProfile',
    mount: () => { wrap(<FinishProfileScreen />); fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ana' } }); },
    save: () => screen.getByRole('button', { name: 'Save' }),
    others: () => [screen.getByRole('button', { name: 'Skip for now' }), screen.getByTestId('finish-profile-settings')],
    form: true,
  },
  {
    name: 'AboutYouScreen',
    mount: () => { wrap(<AboutYouScreen userId="u1" signInEmail={null} onSaved={vi.fn()} onSkip={vi.fn()} onBack={vi.fn()} />); },
    save: () => screen.getByTestId('about-you-save'),
    others: () => [screen.getByTestId('about-you-back'), screen.getByTestId('about-you-skip'), screen.getByTestId('about-you-later')],
  },
  {
    name: 'Dancer4Flow (photo step)',
    mount: () => { wrap(<Dancer4Flow missing={['dance_role', 'avatar_url']} profileId="p1" refetch={vi.fn()} onDone={vi.fn()} prefill={{ first_name: null, city_id: null }} />); },
    save: () => screen.getByRole('button', { name: /^(Next|Finish)$/ }),
    others: () => [screen.getByTestId('dancer4-back')],
    form: true,
  },
  {
    // Brief face-photo-s4 item 1: Dancer4 inside FinishProfile (dancer gate): the shell's settings link waits too.
    name: 'Dancer4 inside FinishProfile (photo step)',
    mount: () => { wrap(<FinishProfileScreen />, '/finish-profile?returnTo=%2Faccount'); },
    save: () => screen.getByRole('button', { name: /^(Next|Finish)$/ }),
    others: () => [screen.getByTestId('dancer4-back'), screen.getByTestId('finish-profile-settings')],
    form: true,
  },
  {
    // Brief face-photo-s4 item 3: the invite page's About step (its parents JoinPage/StepFrame/Strip/Progress hold no other control).
    name: 'Join AboutStep',
    mount: () => {
      wrap(<AboutStep completion={{ missing: ['first_name', 'avatar_url'], profileId: 'p1' }} preview={{ organiserName: 'Ana Club', prefill: null, person: null } as unknown as JoinPreview} linked={false} onSaved={async () => undefined} />);
      fireEvent.change(screen.getByTestId('join-about-first-name'), { target: { value: 'Ana' } });
    },
    save: () => screen.getByTestId('join-about-save'),
    others: () => [],
    form: true,
  },
];
const off = (el: HTMLElement) => (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true';

const toPhoto = async (c: Caller) => {
  c.mount();
  await flush();
  if (c.name.startsWith('Dancer4')) {
    if (c.name.includes('inside')) fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Ana' } });
    else fireEvent.click(screen.getByRole('radio', { name: /lead/i }));
    fireEvent.click(c.save());
    await flush();
  }
  fireEvent.click(screen.getByTestId('stub-photo')); // a photo already set: Save is live until the new one is checked
};

describe.each(CALLERS)('$name while the photo is busy', (c) => {
  it('flag on: save and every leave control are disabled; Enter does not submit', async () => {
    h.stub = true;
    await toPhoto(c);
    expect(off(c.save())).toBe(false);
    fireEvent.click(screen.getByTestId('stub-busy'));
    expect(off(c.save())).toBe(true);
    for (const el of c.others()) expect(off(el)).toBe(true);
    const before = h.save.mock.calls.length + h.saveAbout.mock.calls.length;
    if (c.form) fireEvent.submit(c.save().closest('form') as HTMLFormElement);
    fireEvent.click(c.save());
    await flush();
    expect(h.save.mock.calls.length + h.saveAbout.mock.calls.length).toBe(before);
  });
});

// These callers pass the busy callback whatever the flags say (brief face-photo3-sweep-b), so they have no off case.
const ALWAYS_PASS = ['FinishProfile', 'Dancer4Flow (photo step)', 'Dancer4 inside FinishProfile (photo step)'];
describe.each(CALLERS.filter((c) => !ALWAYS_PASS.includes(c.name)))('$name with the flag off', (c) => {
  it('flag off: busy is not passed, nothing is disabled (as main)', async () => {
    h.stub = true;
    h.flags.facePhoto = false;
    await toPhoto(c);
    fireEvent.click(screen.getByTestId('stub-busy'));
    expect(off(c.save())).toBe(false);
    for (const el of c.others()) expect(off(el)).toBe(false);
  });
});

describe('fix 1 (review r1)', () => {
  afterEach(() => { pc.status = 'incomplete'; });
  const toAbout = async () => {
    pc.status = 'complete';
    wrap(<SelfSignupPage />);
    fireEvent.change(await screen.findByTestId('signup-name'), { target: { value: 'Ana Club' } });
    fireEvent.change(screen.getByTestId('signup-city'), { target: { value: 'Lon' } });
    fireEvent.click(await screen.findByTestId('signup-city-option'));
    fireEvent.click(screen.getByTestId('signup-submit'));
    fireEvent.click(await screen.findByTestId('signup-event-skip'));
    fireEvent.click(await screen.findByTestId('signup-social-skip'));
    fireEvent.click(await screen.findByTestId('signup-continue'));
    await screen.findByTestId('about-you');
  };

  it('SelfSignupPage "Save later" under About you is inert while the photo is busy (flag on)', async () => {
    h.stub = true;
    await toAbout();
    expect(off(screen.getByTestId('signup-save-later'))).toBe(false);
    fireEvent.click(screen.getByTestId('stub-busy'));
    expect(off(screen.getByTestId('signup-save-later'))).toBe(true);
    expect(fireEvent.click(screen.getByTestId('signup-save-later'))).toBe(false); // navigation prevented
    expect(screen.getByTestId('about-you')).toBeTruthy();
  });

  it('SelfSignupPage "Save later" stays live with the flag off (as main)', async () => {
    h.stub = true;
    h.flags.facePhoto = false;
    await toAbout();
    fireEvent.click(screen.getByTestId('stub-busy'));
    expect(off(screen.getByTestId('signup-save-later'))).toBe(false);
  });

  it('AvatarUpload Remove (X) is disabled while a new photo is checked', async () => {
    const chk = deferred<string>();
    h.check.mockReturnValue(chk.promise);
    render(<AvatarUpload value="https://cdn.example/old.jpg" userId="u1" onChange={vi.fn()} onBusyChange={vi.fn()} />);
    expect(off(screen.getByRole('button', { name: 'Remove photo' }))).toBe(false);
    pick();
    await flush();
    expect(off(screen.getByRole('button', { name: 'Remove photo' }))).toBe(true);
    await act(async () => { chk.resolve('no_face'); });
    await flush();
    expect(off(screen.getByRole('button', { name: 'Remove photo' }))).toBe(false);
  });

  it('AboutYouScreen: no new photo can be picked while its Save runs', async () => {
    const sv = deferred<{ kind: 'saved' }>();
    h.saveAbout.mockReturnValue(sv.promise);
    wrap(<AboutYouScreen userId="u1" signInEmail={null} onSaved={vi.fn()} onSkip={vi.fn()} onBack={vi.fn()} />);
    const input = () => document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input().disabled).toBe(false);
    fireEvent.click(screen.getByTestId('about-you-save'));
    await flush();
    expect(h.saveAbout).toHaveBeenCalled();
    expect(input().disabled).toBe(true);
    await act(async () => { sv.resolve({ kind: 'saved' }); });
    await flush();
  });
});

// Brief face-photo-s4 item 2: the teacher Finish your page photo step. Its block already reports busy on
// main (Show my page waits); with the flag on Back waits too. Parent RoleAreaPage is listed in the inventory.
describe('FinishYourPage photo step while the photo is busy', () => {
  const toPhoto = async () => {
    h.stub = true;
    wrap(<FinishYourPage />, '/account/t');
    fireEvent.click(await screen.findByTestId('finish-open'));
    fireEvent.click(await screen.findByTestId('finish-about-next'));
    await screen.findByTestId('finish-photo');
    fireEvent.click(screen.getByTestId('stub-busy'));
  };

  it('flag on: Back and Show my page are disabled', async () => {
    await toPhoto();
    expect(off(screen.getByTestId('finish-back'))).toBe(true);
    expect(off(screen.getByTestId('finish-show-page'))).toBe(true);
    fireEvent.click(screen.getByTestId('finish-back'));
    expect(screen.getByTestId('finish-photo')).toBeTruthy();
  });

  it('flag off: Back stays live (as main)', async () => {
    h.flags.facePhoto = false;
    await toPhoto();
    expect(off(screen.getByTestId('finish-back'))).toBe(false);
  });
});

// Review 3126 r1 nit 2: Dancer4Flow tells its page it is busy, and releases the page when it unmounts mid-check.
describe('Dancer4Flow onPhotoBusyChange', () => {
  it('reports busy, then false when the flow unmounts mid-check', async () => {
    h.stub = true;
    const spy = vi.fn();
    const { unmount } = wrap(<Dancer4Flow missing={['dance_role', 'avatar_url']} profileId="p1" refetch={vi.fn()} onDone={vi.fn()} prefill={{ first_name: null, city_id: null }} onPhotoBusyChange={spy} />);
    await flush();
    fireEvent.click(screen.getByRole('radio', { name: /lead/i }));
    fireEvent.click(screen.getByRole('button', { name: /^(Next|Finish)$/ }));
    await flush();
    fireEvent.click(screen.getByTestId('stub-busy'));
    expect(spy).toHaveBeenLastCalledWith(true);
    unmount();
    expect(spy).toHaveBeenLastCalledWith(false);
  });
});
