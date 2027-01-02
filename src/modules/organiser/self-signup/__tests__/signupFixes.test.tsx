// @vitest-environment jsdom
// P540 prefill, P542 one tap, P543 header and step label, P544 done-screen links.
import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  user: { id: 'u1', email: 'a@b.co' } as { id: string; email: string } | null,
  otp: vi.fn(),
  row: vi.fn(),
  saveAbout: vi.fn(),
  saveProfile: vi.fn(),
  onboard: vi.fn(),
}));
vi.mock('../selfSignupApi', () => ({
  fetchFlagOn: async () => true,
  fetchNameMatches: async () => [],
  onboardOrganiser: (...a: unknown[]) => h.onboard(...a),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready' }) }));
// An existing account: the server does not ask it to finish first (must_finish has its own tests).
vi.mock('@/modules/setup-profile/useMoreQuestions', async (original) => ({ ...(await original<object>()), useMustFinish: () => ({ mustFinish: false, left: false, waiting: false }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: h.user ? 'complete' : 'signed_out', missing: [], profileId: h.user ? 'p1' : null, refetch: vi.fn() }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { signInWithOtp: (...a: unknown[]) => h.otp(...a) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => h.row() }) }) }),
  },
}));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: (...a: unknown[]) => h.saveProfile(...a) }));
vi.mock('@/modules/organiser/claim-link/claimLinkApi', () => ({ saveAboutYou: (...a: unknown[]) => h.saveAbout(...a) }));
vi.mock('@/components/profile/AvatarUpload', () => ({
  AvatarUpload: ({ value, onChange }: { value: string | null; onChange: (u: string) => void }) => (
    <button type="button" data-testid="photo" onClick={() => onChange('https://x/new.jpg')}>{value ?? 'no photo'}</button>
  ),
}));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({
  default: ({ children, breadcrumbs }: { children: React.ReactNode; breadcrumbs: { label: string }[] }) => (
    <div><nav data-testid="crumbs">{breadcrumbs.map((b) => b.label).join('>')}</nav>{children}</div>
  ),
}));
vi.mock('@/modules/organiser/home/onboarding/citySearch', () => ({ searchCities: async () => [{ id: 'c1', label: 'London, UK' }] }));
vi.mock('@/pages/NotFound', () => ({ default: () => <div>not found</div> }));

async function mount() {
  const { default: Page, resetStartOrganiserGate } = await import('../SelfSignupPage');
  const { MemoryRouter } = await import('react-router-dom');
  resetStartOrganiserGate();
  return render(<StrictMode><MemoryRouter><Page /></MemoryRouter></StrictMode>);
}

async function toResult() {
  await mount();
  fireEvent.change(await screen.findByTestId('signup-name'), { target: { value: 'Latin Nights' } });
  fireEvent.change(screen.getByTestId('signup-city'), { target: { value: 'Lon' } });
  fireEvent.click(await screen.findByTestId('signup-city-option'));
  fireEvent.click(screen.getByTestId('signup-submit'));
  fireEvent.click(screen.getByTestId('signup-event-skip'));
  fireEvent.click(screen.getByTestId('signup-social-skip'));
  await screen.findByTestId('signup-continue');
}
async function toAbout() {
  await toResult();
  fireEvent.click(screen.getByTestId('signup-continue'));
  return (await screen.findByTestId('about-you-name')) as HTMLInputElement;
}

afterEach(() => cleanup());
beforeEach(() => {
  h.user = { id: 'u1', email: 'a@b.co' };
  h.otp.mockReset().mockResolvedValue({ error: null });
  h.row.mockReset().mockResolvedValue({ data: { first_name: 'Ana', avatar_url: 'https://x/a.jpg' }, error: null });
  h.saveAbout.mockReset().mockResolvedValue({ kind: 'saved', profileComplete: true });
  h.saveProfile.mockReset().mockResolvedValue({});
  h.onboard.mockReset().mockResolvedValue({ kind: 'success', outcome: 'created', organiserId: 'o1', slug: 'latin-nights', displayName: 'Latin Nights' });
});

describe('P540: About you shows what was already given', () => {
  it('prefills the saved name and photo; saving untouched writes nothing to the dancer profile', async () => {
    const name = await toAbout();
    await waitFor(() => expect(name.value).toBe('Ana'));
    expect(screen.getByTestId('photo').textContent).toBe('https://x/a.jpg');
    fireEvent.click(screen.getByTestId('about-you-save'));
    await screen.findByTestId('signup-done-line');
    expect(h.saveProfile).not.toHaveBeenCalled();
    expect(h.saveAbout).toHaveBeenCalledWith(expect.objectContaining({ p_first_name: 'Ana', p_avatar_url: 'https://x/a.jpg' }));
  });

  it('an edited name and photo are saved through the profile write', async () => {
    const name = await toAbout();
    await waitFor(() => expect(name.value).toBe('Ana'));
    fireEvent.change(name, { target: { value: 'Anna' } });
    fireEvent.click(screen.getByTestId('photo'));
    fireEvent.click(screen.getByTestId('about-you-save'));
    await screen.findByTestId('signup-done-line');
    expect(h.saveProfile).toHaveBeenCalledWith({ first_name: 'Anna', avatar_url: 'https://x/new.jpg' });
  });

  it('a failed profile write shows the failure screen and keeps the typed name', async () => {
    h.saveProfile.mockRejectedValue(new Error('boom'));
    const name = await toAbout();
    await waitFor(() => expect(name.value).toBe('Ana'));
    fireEvent.change(name, { target: { value: 'Anna' } });
    fireEvent.click(screen.getByTestId('about-you-save'));
    fireEvent.click(await screen.findByTestId('about-you-try-again'));
    expect((screen.getByTestId('about-you-name') as HTMLInputElement).value).toBe('Anna');
    expect(h.saveAbout).not.toHaveBeenCalled();
  });

  it('a failed read still writes what the person types; Save waits while it is being read', async () => {
    let answer: (v: unknown) => void = () => {};
    h.row.mockImplementation(() => new Promise((r) => { answer = r; }));
    const name = await toAbout();
    const save = screen.getByTestId('about-you-save') as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    answer({ data: null, error: { message: 'boom' } });
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.change(name, { target: { value: 'Anna' } });
    fireEvent.click(save);
    await screen.findByTestId('signup-done-line');
    expect(h.saveProfile).toHaveBeenCalledWith({ first_name: 'Anna' });
  });

  it.each([
    ['no saved name or photo', { data: { first_name: null, avatar_url: null }, error: null }],
    ['no profile row', { data: null, error: null }],
  ])('%s: the fields are empty', async (_n, reply) => {
    h.row.mockResolvedValue(reply);
    const name = await toAbout();
    expect(name.value).toBe('');
    expect(screen.getByTestId('photo').textContent).toBe('no photo');
  });
});

describe('P542: "Email me a code" sends on the first tap', () => {
  async function tapSend() {
    h.user = null;
    await mount();
    fireEvent.change(await screen.findByTestId('signup-email'), { target: { value: 'new@b.co' } });
    const button = screen.getByTestId('signup-send');
    fireEvent.click(button);
    fireEvent.click(button);
  }

  it('one tap (or a double tap) sends exactly once', async () => {
    await tapSend();
    await screen.findByTestId('email-code-input');
    expect(h.otp).toHaveBeenCalledTimes(1);
  });

  it('a brand-new email may create the account: the send uses shouldCreateUser: true', async () => {
    await tapSend();
    await screen.findByTestId('email-code-input');
    expect(h.otp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'new@b.co',
      options: expect.objectContaining({ shouldCreateUser: true }),
    }));
  });

  it('a failed send shows the error, leaves the button tappable and keeps the typed email', async () => {
    h.otp.mockResolvedValue({ error: { message: 'boom' } });
    await tapSend();
    expect((await screen.findByRole('alert')).textContent).toContain('We could not send the code');
    expect(h.otp).toHaveBeenCalledTimes(1);
    expect((screen.getByTestId('email-code-send') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByTestId('signup-back'));
    expect((screen.getByTestId('signup-email') as HTMLInputElement).value).toBe('new@b.co');
  });
});

describe('P543: header and step label', () => {
  it('says "List your events", with no step count after finishing the dancer profile', async () => {
    await mount();
    const { markSentToFinish } = await import('../startOrganiserGate');
    markSentToFinish('u1');
    fireEvent.change(await screen.findByTestId('signup-name'), { target: { value: 'La' } });
    expect(screen.getByTestId('signup-profile-done').textContent).toBe('Your dancer profile is done.');
    expect(screen.getByTestId('crumbs').textContent).toContain('List your events');
    expect(screen.queryByText(/Step \d of \d/)).toBeNull();
  });
});

describe('P544: done screen links', () => {
  async function toDone() {
    await toAbout();
    fireEvent.click(screen.getByTestId('about-you-skip'));
    await screen.findByTestId('signup-done-line');
  }

  it('"See my page" opens the public page, "Go to organiser home" the organiser home', async () => {
    await toDone();
    expect(screen.getByRole('link', { name: 'See my page' }).getAttribute('href')).toBe('/organisers/latin-nights');
    expect(screen.getByRole('link', { name: 'Go to organiser home' }).getAttribute('href')).toBe('/account/o');
  });

  it('no public page yet: only the organiser home link', async () => {
    h.onboard.mockResolvedValue({ kind: 'success', outcome: 'created', organiserId: 'o1', slug: null, displayName: 'Latin Nights' });
    await toDone();
    expect(screen.queryByTestId('signup-open-page')).toBeNull();
    expect(screen.getByRole('link', { name: 'Go to organiser home' })).toBeTruthy();
  });
});
